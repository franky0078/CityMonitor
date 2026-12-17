using Colossal.UI.Binding;
using Game;
using Game.Buildings;
using Game.Citizens;
using Game.Common;
using Game.Companies;
using Game.Prefabs;
using Game.SceneFlow;
using Game.Simulation;
using Game.Tools;
using Game.UI;
using Game.UI.InGame;
using CityMonitor.Logic;
using CityMonitor.UI;
using System.Collections.Generic;
using Unity.Collections;
using Unity.Entities;
using Unity.Jobs;

namespace CityMonitor
{
    public partial class EmploymentUISystem : UISystemBase
    {
        private const string Group = "cityMonitor";

        private ValueBinding<CityMonitorData> _dataBinding;
        private ValueBinding<string> _uiStateBinding;
        private ValueBinding<int> _layoutRevisionBinding;
        private int _layoutRevision;
        private readonly List<System.Action> _settingRefreshers = new List<System.Action>();

        private EntityQuery _potentialWorkforceQuery;
        private EntityQuery _workplaceQuery;
        private EntityQuery _schoolQuery;

        private float _timer = 0f;

        private float _updateIntervalSeconds = 15f;
        private CityMonitorData _lastData;
        private bool _hasPublishedData;
        private PostInfoviewUISystem _postInfoviewSystem;
        private SimulationSystem _simulationSystem;

        // Asynchrone Zählung: Ergebnis wird in einem späteren Frame abgeholt (kein Complete() beim Einplanen)
        private NativeArray<int> _workforceResult;
        private NativeArray<int> _jobResult;
        private NativeArray<int> _schoolResult;
        private JobHandle _pendingHandle;
        private bool _calcPending;
        private bool _pendingRecordTrend;
        private bool _pendingUnemployment, _pendingJobs, _pendingElementary, _pendingHighSchool, _pendingCollege, _pendingUniversity;

        private ComponentTypeHandle<Citizen> _citizenType;
        private ComponentTypeHandle<HealthProblem> _healthProblemType;
        private ComponentTypeHandle<HouseholdMember> _householdMemberType;
        private ComponentTypeHandle<Worker> _workerType;
        private ComponentLookup<Household> _households;
        private ComponentLookup<Game.Agents.MovingAway> _movingAways;
        private ComponentTypeHandle<WorkProvider> _workProviderType;
        private BufferTypeHandle<Employee> _employeeType;
        private ComponentTypeHandle<PrefabRef> _prefabRefType;
        private BufferTypeHandle<Efficiency> _efficiencyType;
        private BufferTypeHandle<InstalledUpgrade> _installedUpgradeType;
        private BufferTypeHandle<Game.Buildings.Student> _studentType;
        private ComponentLookup<PrefabRef> _prefabRefs;
        private ComponentLookup<SchoolData> _schoolDatas;

        // Verlauf der letzten Messungen für Trendpfeil und Verlaufskurve im Tooltip
        private readonly MetricTrendRecorder _trends = new MetricTrendRecorder();
        private ValueBinding<TrendHistoryData> _trendHistoryBinding;
        private ValueBinding<int> _trendEpochBinding;
        private int _trendEpoch;

        // Nach dem Laden liefern die Vanilla-Werte kurz 0; diese Messtakte nicht aufzeichnen.
        private const int TrendWarmupTicks = 2;
        private int _trendWarmup = TrendWarmupTicks;

        protected override void OnCreate()
        {
            base.OnCreate();
            _postInfoviewSystem = World.GetOrCreateSystemManaged<PostInfoviewUISystem>();
            _simulationSystem = World.GetOrCreateSystemManaged<SimulationSystem>();
            Mod.Log.Info("EmploymentUISystem (Binding) gestartet.");

            SetupQueries();
            SetupJobData();
            AddSettingBinding<int>("iconBarBlurStrength", () => System.Math.Max(0, System.Math.Min(30, Mod.Setting?.IconBarBlurStrength ?? 10)));
            AddSettingBinding<bool>("showStatusRing", () => Mod.Setting?.ShowStatusRing ?? true);
            AddSettingBinding<bool>("segmentedStatusRing", () => Mod.Setting?.SegmentedStatusRing ?? false);
            AddSettingBinding<bool>("showIconValues", () => Mod.Setting?.ShowIconValues ?? false);
            AddSettingBinding<int>("iconValuePosition", () => System.Math.Max(0, System.Math.Min(2, (int)(Mod.Setting?.IconValuePosition ?? IconValuePlacement.Below))));
            AddSettingBinding<bool>("iconBarBackground", () => Mod.Setting?.IconBarBackground ?? false);
            AddSettingBinding<bool>("iconBarBlur", () => Mod.Setting?.IconBarBlur ?? true);
            AddSettingBinding<int>("iconBarRed", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarRed ?? 25)));
            AddSettingBinding<int>("iconBarGreen", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarGreen ?? 43)));
            AddSettingBinding<int>("iconBarBlue", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarBlue ?? 57)));
            AddSettingBinding<int>("iconBarTransparency", () => System.Math.Max(0, System.Math.Min(100, Mod.Setting?.IconBarTransparency ?? 40)));
            AddSettingBinding<bool>("warningOpaque", () => Mod.Setting?.WarningOpaque ?? false);
            AddSettingBinding<bool>("criticalEnlargement", () => Mod.Setting?.CriticalEnlargement ?? false);
            AddSettingBinding<bool>("normalRowReorder", () => Mod.Setting?.NormalRowReorder ?? false);
            AddSettingBinding<string>("normalRowOrder", () => Mod.Setting?.NormalRowOrder ?? "[]");


            AddBinding(_dataBinding = new ValueBinding<CityMonitorData>(
                Group, "data", default, new ValueWriter<CityMonitorData>()));

            AddBinding(_trendHistoryBinding = new ValueBinding<TrendHistoryData>(
                Group, "trendHistory", TrendHistoryData.Empty, new ValueWriter<TrendHistoryData>()));

            // Erhöht sich bei jedem Zurücksetzen, damit das Frontend seine Werte neu meldet.
            AddBinding(_trendEpochBinding = new ValueBinding<int>(Group, "trendEpoch", 0));

            // Frontend meldet die aktuell angezeigten Vanilla-Werte (Feuer, Strom, Verkehr …).
            AddBinding(new TriggerBinding<string, float>(Group, "trendSample",
                (id, value) => _trends.Report(id, value)));

            AddBinding(new TriggerBinding<string>(Group, "trendStop",
                id => _trends.StopReporting(id)));

            AddSettingBinding<bool>("showPanel", () => Mod.Setting?.ShowPanel ?? true);

            AddSettingBinding<bool>("luminaNumberFix", () => Mod.Setting?.LuminaNumberFix ?? false);

            AddSettingBinding<int>("buttonLocation", () => (int)(Mod.Setting?.ButtonLocation ?? ModButtonLocation.Standard));

            AddSettingBinding<bool>("compactValues", () => Mod.Setting?.CompactValues ?? false);
            AddSettingBinding<bool>("detailedTooltips", () => Mod.Setting?.DetailedTooltips ?? false);

            AddSettingBinding<bool>("showLabels", () => Mod.Setting?.ShowLabels ?? false);

            AddSettingBinding<bool>("iconOnlyMode", () => Mod.Setting?.IconOnlyMode ?? false);

            AddSettingBinding<int>("iconOrientation", () => (int)(Mod.Setting?.IconOrientation ?? IconBarOrientation.Horizontal));

            AddSettingBinding<int>("iconBarLines", () => Mod.Setting?.IconBarLines ?? 1);

            AddSettingBinding<bool>("iconPositionLocked", () => Mod.Setting?.IconPositionLocked ?? false);

            AddSettingBinding<bool>("iconVisibilityEditMode", () => Mod.Setting?.IconVisibilityEditMode ?? false);

            AddSettingBinding<int>("iconBackgroundTransparency", () => ClampPercent(Mod.Setting?.IconBackgroundTransparency ?? 40));

            AddSettingBinding<bool>("iconOpaqueOnHover", () => Mod.Setting?.IconOpaqueOnHover ?? true);

            AddSettingBinding<bool>("allIconsOpaqueOnHover", () => Mod.Setting?.AllIconsOpaqueOnHover ?? false);

            AddSettingBinding<int>("iconBackgroundDarkening", () => ClampPercent(Mod.Setting?.IconBackgroundDarkening ?? 15));

            AddSettingBinding<int>("iconSize", () => ClampIconSize(Mod.Setting?.IconSize ?? 30));

            AddSettingBinding<int>("iconGap", () => ClampIconGap(Mod.Setting?.IconGap ?? 5));

            AddSettingBinding<string>("hiddenIcons", () => Mod.Setting?.HiddenIcons ?? "[]");

            AddSettingBinding<string>("hiddenNormalStats", () => Mod.Setting?.HiddenNormalStats ?? "[]");

            AddSettingBinding<string>("iconOrder", () => Mod.Setting?.IconOrder ?? "[]");

            AddSettingBinding<int>("unemploymentGreenMax", () => ClampPercent(Mod.Setting?.UnemploymentGreenMax ?? 5));
            AddSettingBinding<int>("unemploymentYellowMax", () => ClampPercent(Mod.Setting?.UnemploymentYellowMax ?? 10));
            AddSettingBinding<int>("homelessGreenMax", () => ClampPercent(Mod.Setting?.HomelessGreenMax ?? 1));
            AddSettingBinding<int>("homelessYellowMax", () => ClampPercent(Mod.Setting?.HomelessYellowMax ?? 3));
            AddSettingBinding<int>("openJobsYellowMin", () => ClampPercent(Mod.Setting?.OpenJobsYellowMin ?? 1));
            AddSettingBinding<int>("openJobsGreenMin", () => ClampPercent(Mod.Setting?.OpenJobsGreenMin ?? 5));
            AddSettingBinding<int>("schoolYellowMin", () => ClampPercent(Mod.Setting?.SchoolYellowMin ?? 3));
            AddSettingBinding<int>("schoolGreenMin", () => ClampPercent(Mod.Setting?.SchoolGreenMin ?? 10));
            AddSettingBinding<int>("availabilityYellowMin", () => ClampPercent(Mod.Setting?.AvailabilityYellowMin ?? 40));
            AddSettingBinding<int>("availabilityGreenMin", () => ClampPercent(Mod.Setting?.AvailabilityGreenMin ?? 60));
            AddSettingBinding<int>("trafficYellowMin", () => ClampPercent(Mod.Setting?.TrafficYellowMin ?? 50));
            AddSettingBinding<int>("trafficGreenMin", () => ClampPercent(Mod.Setting?.TrafficGreenMin ?? 70));
            AddSettingBinding<int>("fireHazardGreenMax", () => ClampPercent(Mod.Setting?.FireHazardGreenMax ?? 33));
            AddSettingBinding<int>("fireHazardYellowMax", () => ClampPercent(Mod.Setting?.FireHazardYellowMax ?? 66));
            AddSettingBinding<int>("crimeRiskGreenMax", () => ClampPercent(Mod.Setting?.CrimeRiskGreenMax ?? 33));
            AddSettingBinding<int>("crimeRiskYellowMax", () => ClampPercent(Mod.Setting?.CrimeRiskYellowMax ?? 66));

            _updateIntervalSeconds = ClampUpdateInterval(Mod.Setting?.UpdateIntervalSeconds ?? 15f);

            if (Mod.Setting != null)
            {
                Mod.Setting.onSettingsApplied += OnSettingsApplied;
            }

            // Persistenter UI-Zustand und Symbolkonfiguration
            AddBinding(_uiStateBinding = new ValueBinding<string>(Group, "uiState", Mod.Setting?.UiState ?? ""));
            AddBinding(_layoutRevisionBinding = new ValueBinding<int>(Group, "layoutRevision", 0));
            AddBinding(new TriggerBinding(Group, "refreshUiSettings", () =>
            {
                // A new game UI must receive current settings before restoring its layout.
                _uiStateBinding.Update(Mod.Setting?.UiState ?? "");
                RefreshSettingsBindings();
                _layoutRevisionBinding.Update(++_layoutRevision);
            }));

            AddBinding(new TriggerBinding<string>(Group, "saveUiState", (json) =>
            {
                if (Mod.Setting != null)
                {
                    Mod.Setting.UiState = json;
                    _uiStateBinding.Update(json);
                    Mod.Setting.ApplyAndSave();
                }
            }));

            AddBinding(new TriggerBinding<string>(Group, "saveHiddenIcons", (json) =>
            {
                if (Mod.Setting != null)
                {
                    Mod.Setting.HiddenIcons = string.IsNullOrWhiteSpace(json)
                        ? "[]"
                        : json;
                    Mod.Setting.ApplyAndSave();
                }
            }));

            AddBinding(new TriggerBinding<string>(Group, "saveHiddenNormalStats", (json) =>
            {
                if (Mod.Setting != null)
                {
                    Mod.Setting.HiddenNormalStats = string.IsNullOrWhiteSpace(json)
                        ? "[]"
                        : json;
                    Mod.Setting.ApplyAndSave();
                }
            }));

            AddBinding(new TriggerBinding<string, int>(Group, "setVisualOption", (key, value) =>
            {
                if (Mod.Setting == null) return;
                switch (key)
                {
                    case "IconOnlyMode": Mod.Setting.IconOnlyMode = value != 0; break;
                    case "ShowLabels": Mod.Setting.ShowLabels = value != 0; break;
                    case "CompactValues": Mod.Setting.CompactValues = value != 0; break;
                    case "DetailedTooltips": Mod.Setting.DetailedTooltips = value != 0; break;
                    case "IconOrientation": Mod.Setting.IconOrientation = (IconBarOrientation)(System.Math.Max(0, System.Math.Min(1, value))); break;
                    case "IconBarLines": Mod.Setting.IconBarLines = value; break;
                    case "IconPositionLocked": Mod.Setting.IconPositionLocked = value != 0; break;
                    case "IconVisibilityEditMode": Mod.Setting.IconVisibilityEditMode = value != 0; break;
                    case "IconBackgroundTransparency": Mod.Setting.IconBackgroundTransparency = System.Math.Max(0, System.Math.Min(100, value)); break;
                    case "IconOpaqueOnHover": Mod.Setting.IconOpaqueOnHover = value != 0; break;
                    case "AllIconsOpaqueOnHover": Mod.Setting.AllIconsOpaqueOnHover = value != 0; break;
                    case "IconBackgroundDarkening": Mod.Setting.IconBackgroundDarkening = System.Math.Max(0, System.Math.Min(100, value)); break;
                    case "IconSize": Mod.Setting.IconSize = System.Math.Max(22, System.Math.Min(50, value)); break;
                    case "IconGap": Mod.Setting.IconGap = System.Math.Max(0, System.Math.Min(20, value)); break;
                    case "ShowStatusRing": Mod.Setting.ShowStatusRing = value != 0; break;
                    case "SegmentedStatusRing": Mod.Setting.SegmentedStatusRing = value != 0; break;
                    case "ShowIconValues": Mod.Setting.ShowIconValues = value != 0; break;
                    case "IconValuePosition": Mod.Setting.IconValuePosition = (IconValuePlacement)(System.Math.Max(0, System.Math.Min(2, value))); break;
                    case "IconBarBackground": Mod.Setting.IconBarBackground = value != 0; break;
                    case "IconBarBlur": Mod.Setting.IconBarBlur = value != 0; break;
                    case "IconBarBlurStrength": Mod.Setting.IconBarBlurStrength = System.Math.Max(0, System.Math.Min(30, value)); break;
                    case "IconBarRed": Mod.Setting.IconBarRed = System.Math.Max(0, System.Math.Min(255, value)); break;
                    case "IconBarGreen": Mod.Setting.IconBarGreen = System.Math.Max(0, System.Math.Min(255, value)); break;
                    case "IconBarBlue": Mod.Setting.IconBarBlue = System.Math.Max(0, System.Math.Min(255, value)); break;
                    case "IconBarTransparency": Mod.Setting.IconBarTransparency = System.Math.Max(0, System.Math.Min(100, value)); break;
                    case "WarningOpaque": Mod.Setting.WarningOpaque = value != 0; break;
                    case "CriticalEnlargement": Mod.Setting.CriticalEnlargement = value != 0; break;
                    case "NormalRowReorder": Mod.Setting.NormalRowReorder = value != 0; break;
                    case "ShowAllIcons": Mod.Setting.HiddenIcons = "[]"; break;
                    case "ResetIconOrder": Mod.Setting.IconOrder = "[]"; break;
                    case "ShowAllNormalStats": Mod.Setting.HiddenNormalStats = "[]"; break;
                    case "ResetNormalRowOrder": Mod.Setting.NormalRowOrder = "[]"; break;
                    default: return;
                }
                Mod.Setting.ApplyAndSave();
            }));

            AddBinding(new TriggerBinding<string>(Group, "saveNormalRowOrder", (json) =>
            {
                if (Mod.Setting == null) return;
                Mod.Setting.NormalRowOrder = string.IsNullOrWhiteSpace(json) ? "[]" : json;
                Mod.Setting.ApplyAndSave();
            }));

            AddBinding(new TriggerBinding<string>(Group, "saveIconOrder", (json) =>
            {
                if (Mod.Setting != null)
                {
                    Mod.Setting.IconOrder = string.IsNullOrWhiteSpace(json)
                        ? "[]"
                        : json;
                    Mod.Setting.ApplyAndSave();
                }
            }));

            RefreshSettingsBindings();
        }

        protected override void OnUpdate()
        {
            base.OnUpdate();

            // Fertige Zählung abholen, sobald der Job durch ist
            if (_calcPending && _pendingHandle.IsCompleted)
                FinishCalculation();

            if (GameManager.instance.gameMode != GameMode.Game)
                return;

            _timer += SystemAPI.Time.DeltaTime;

            if (_timer < _updateIntervalSeconds)
                return;

            // Vorherige Zählung noch nicht fertig: erst abschließen, damit kein Ergebnis verloren geht
            if (_calcPending)
                FinishCalculation();

            _timer = 0f;
            RefreshPostAvailability();

            bool recordTrend = IsSimulationRunning();
            if (recordTrend && _trendWarmup > 0)
            {
                _trendWarmup--;
                recordTrend = false;
            }

            ScheduleCalculation(recordTrend);
        }

        private bool IsSimulationRunning() =>
            _simulationSystem == null || _simulationSystem.selectedSpeed > 0f;

        // Neuer Spielstand: Verlauf der vorherigen Stadt verwerfen.
        protected override void OnGamePreload(Colossal.Serialization.Entities.Purpose purpose, GameMode mode)
        {
            base.OnGamePreload(purpose, mode);
            CancelCalculation();
            ResetTrends();
        }

        private void ResetTrends()
        {
            _trends.Clear();
            _trendWarmup = TrendWarmupTicks;
            _trendHistoryBinding?.Update(TrendHistoryData.Empty);
            _trendEpochBinding?.Update(++_trendEpoch);
        }

        private void RefreshPostAvailability()
        {
            if (Mod.Setting?.ShowPanel != true)
                return;

            bool iconOnlyMode = Mod.Setting.IconOnlyMode;
            string hiddenItems = iconOnlyMode
                ? Mod.Setting.HiddenIcons
                : Mod.Setting.HiddenNormalStats;
            bool editMode = Mod.Setting.IconVisibilityEditMode;

            if (!editMode && IsItemHidden(hiddenItems, "post"))
                return;

            // Refresh the game's own indicator without switching the active infoview.
            _postInfoviewSystem.RequestUpdate();
        }

        protected override void OnDestroy()
        {
            CancelCalculation();
            if (_workforceResult.IsCreated) _workforceResult.Dispose();
            if (_jobResult.IsCreated) _jobResult.Dispose();
            if (_schoolResult.IsCreated) _schoolResult.Dispose();

            if (Mod.Setting != null)
            {
                Mod.Setting.onSettingsApplied -= OnSettingsApplied;
            }

            base.OnDestroy();
        }

        private void OnSettingsApplied(Game.Settings.Setting setting)
        {
            RefreshSettingsBindings();

            Mod.Log.Info(
                $"UI settings applied: ShowPanel={Mod.Setting?.ShowPanel}, " +
                $"CompactValues={Mod.Setting?.CompactValues}, " +
                $"ShowLabels={Mod.Setting?.ShowLabels}, " +
                $"IconOnlyMode={Mod.Setting?.IconOnlyMode}, " +
                $"IconOrientation={Mod.Setting?.IconOrientation}, " +
                $"IconPositionLocked={Mod.Setting?.IconPositionLocked}, " +
                $"IconVisibilityEditMode={Mod.Setting?.IconVisibilityEditMode}, " +
                $"IconBackgroundTransparency={ClampPercent(Mod.Setting?.IconBackgroundTransparency ?? 40)}%, " +
                $"IconBackgroundDarkening={ClampPercent(Mod.Setting?.IconBackgroundDarkening ?? 15)}%, " +
                $"IconSize={ClampIconSize(Mod.Setting?.IconSize ?? 30)}, " +
                $"IconGap={ClampIconGap(Mod.Setting?.IconGap ?? 5)}, " +
                $"UpdateInterval={_updateIntervalSeconds}s");
        }

        // Einstellungswert als ValueBinding; Update nur bei geänderten Einstellungen statt jeden Frame
        private void AddSettingBinding<T>(string name, System.Func<T> read)
        {
            var binding = new ValueBinding<T>(Group, name, read());
            AddBinding(binding);
            _settingRefreshers.Add(() => binding.Update(read()));
        }

        private void RefreshSettingsBindings()
        {
            foreach (var refresh in _settingRefreshers)
                refresh();

            _updateIntervalSeconds = ClampUpdateInterval(
                Mod.Setting?.UpdateIntervalSeconds ?? 15f);

            _timer = _updateIntervalSeconds;
        }

        private static float ClampUpdateInterval(float value)
        {
            if (value < 0.5f) return 0.5f;
            if (value > 60f) return 60f;
            return value;
        }

        private static int ClampPercent(int value)
        {
            if (value < 0) return 0;
            if (value > 100) return 100;
            return value;
        }

        private static int ClampIconSize(int value)
        {
            if (value < 22) return 22;
            if (value > 50) return 50;
            return value;
        }

        private static int ClampIconGap(int value)
        {
            if (value < 0) return 0;
            if (value > 20) return 20;
            return value;
        }

        // Nur sichtbare lokale Kennzahlen zählen; Burst-Jobs laufen im Hintergrund
        private void ScheduleCalculation(bool recordTrend)
        {
            bool iconOnlyMode = Mod.Setting?.IconOnlyMode == true;
            bool normalEditMode =
                !iconOnlyMode &&
                Mod.Setting?.IconVisibilityEditMode == true;

            bool optimizeHiddenItems = !normalEditMode;
            string hiddenItems = iconOnlyMode
                ? Mod.Setting?.HiddenIcons ?? "[]"
                : Mod.Setting?.HiddenNormalStats ?? "[]";

            _pendingUnemployment =
                !optimizeHiddenItems ||
                (iconOnlyMode
                    ? !IsItemHidden(hiddenItems, "unemployment")
                    : !IsItemHidden(hiddenItems, "unemployed") ||
                      !IsItemHidden(hiddenItems, "unemployment"));

            _pendingJobs = !optimizeHiddenItems || !IsItemHidden(hiddenItems, "jobs");
            _pendingElementary = !optimizeHiddenItems || !IsItemHidden(hiddenItems, "elementary");
            _pendingHighSchool = !optimizeHiddenItems || !IsItemHidden(hiddenItems, "highschool");
            _pendingCollege = !optimizeHiddenItems || !IsItemHidden(hiddenItems, "college");
            _pendingUniversity = !optimizeHiddenItems || !IsItemHidden(hiddenItems, "university");
            _pendingRecordTrend = recordTrend;

            bool updateSchools = _pendingElementary || _pendingHighSchool || _pendingCollege || _pendingUniversity;

            if (!_pendingUnemployment && !_pendingJobs && !updateSchools)
            {
                // Alles ausgeblendet: nur einmalig Startwerte veröffentlichen
                PublishCalculation();
                return;
            }

            JobHandle input = Dependency;
            JobHandle combined = input;

            if (_pendingUnemployment)
            {
                Clear(_workforceResult);
                _citizenType.Update(this);
                _healthProblemType.Update(this);
                _householdMemberType.Update(this);
                _workerType.Update(this);
                _households.Update(this);
                _movingAways.Update(this);

                var job = new EmploymentCalculator.WorkforceJob
                {
                    CitizenType = _citizenType,
                    HealthProblemType = _healthProblemType,
                    HouseholdMemberType = _householdMemberType,
                    WorkerType = _workerType,
                    Households = _households,
                    MovingAways = _movingAways,
                    Result = _workforceResult,
                };
                combined = JobHandle.CombineDependencies(combined, job.Schedule(_potentialWorkforceQuery, input));
            }

            if (_pendingJobs)
            {
                Clear(_jobResult);
                _workProviderType.Update(this);
                _employeeType.Update(this);

                var job = new EmploymentCalculator.JobsJob
                {
                    WorkProviderType = _workProviderType,
                    EmployeeType = _employeeType,
                    Result = _jobResult,
                };
                combined = JobHandle.CombineDependencies(combined, job.Schedule(_workplaceQuery, input));
            }

            if (updateSchools)
            {
                Clear(_schoolResult);
                _prefabRefType.Update(this);
                _efficiencyType.Update(this);
                _installedUpgradeType.Update(this);
                _studentType.Update(this);
                _prefabRefs.Update(this);
                _schoolDatas.Update(this);

                var job = new EmploymentCalculator.SchoolsJob
                {
                    PrefabRefType = _prefabRefType,
                    EfficiencyType = _efficiencyType,
                    InstalledUpgradeType = _installedUpgradeType,
                    StudentType = _studentType,
                    PrefabRefs = _prefabRefs,
                    SchoolDatas = _schoolDatas,
                    Result = _schoolResult,
                };
                combined = JobHandle.CombineDependencies(combined, job.Schedule(_schoolQuery, input));
            }

            // Lesezugriffe registrieren, damit schreibende Spielsysteme auf die Jobs warten
            Dependency = combined;
            _pendingHandle = combined;
            _calcPending = true;
        }

        private void FinishCalculation()
        {
            _pendingHandle.Complete();
            _calcPending = false;
            PublishCalculation();
        }

        private void CancelCalculation()
        {
            if (!_calcPending) return;
            _pendingHandle.Complete();
            _calcPending = false;
        }

        private static void Clear(NativeArray<int> array)
        {
            for (int i = 0; i < array.Length; i++)
                array[i] = 0;
        }

        private void PublishCalculation()
        {
            bool updateUnemployment = _pendingUnemployment;
            bool updateJobs = _pendingJobs;
            bool updateElementary = _pendingElementary;
            bool updateHighSchool = _pendingHighSchool;
            bool updateCollege = _pendingCollege;
            bool updateUniversity = _pendingUniversity;
            bool updateSchools = updateElementary || updateHighSchool || updateCollege || updateUniversity;
            bool recordTrend = _pendingRecordTrend;

            CityMonitorData data = _lastData;

            if (updateUnemployment)
            {
                var wf = EmploymentCalculator.ReadWorkforce(_workforceResult);

                data.UnemployedCount = wf.TotalUnemployed;
                data.UnemploymentRate = wf.TotalWorkforce > 0
                    ? (float)wf.TotalUnemployed / wf.TotalWorkforce * 100f
                    : 0f;
            }

            if (updateJobs)
            {
                var jobs = EmploymentCalculator.ReadJobs(_jobResult);

                data.OpenJobs = jobs.OpenSlots;
                data.TotalJobSlots = jobs.TotalCapacity;
            }

            if (updateSchools)
            {
                var schools = EmploymentCalculator.ReadSchools(_schoolResult);
                if (updateElementary)
                {
                    data.ElementaryStudents = schools.ElementaryStudents;
                    data.ElementaryFreeSlots =
                        EmploymentCalculator.CalculateFreeSchoolSlots(
                            schools.ElementaryCapacity,
                            schools.ElementaryStudents);
                }

                if (updateHighSchool)
                {
                    data.HighSchoolStudents = schools.HighSchoolStudents;
                    data.HighSchoolFreeSlots =
                        EmploymentCalculator.CalculateFreeSchoolSlots(
                            schools.HighSchoolCapacity,
                            schools.HighSchoolStudents);
                }

                if (updateCollege)
                {
                    data.CollegeStudents = schools.CollegeStudents;
                    data.CollegeFreeSlots =
                        EmploymentCalculator.CalculateFreeSchoolSlots(
                            schools.CollegeCapacity,
                            schools.CollegeStudents);
                }

                if (updateUniversity)
                {
                    data.UniversityStudents = schools.UniversityStudents;
                    data.UniversityFreeSlots =
                        EmploymentCalculator.CalculateFreeSchoolSlots(
                            schools.UniversityCapacity,
                            schools.UniversityStudents);
                }
            }

            _lastData = data;

            // Gleiche Prozentwerte wie der Statusring im Frontend
            if (recordTrend)
            {
                if (updateUnemployment)
                    _trends.Record("unemployment", data.UnemploymentRate);

                if (updateJobs)
                    _trends.Record("jobs", SharePercent(data.OpenJobs, data.TotalJobSlots));

                if (updateElementary)
                    _trends.Record("elementary", SharePercent(data.ElementaryFreeSlots,
                        data.ElementaryStudents + data.ElementaryFreeSlots));

                if (updateHighSchool)
                    _trends.Record("highschool", SharePercent(data.HighSchoolFreeSlots,
                        data.HighSchoolStudents + data.HighSchoolFreeSlots));

                if (updateCollege)
                    _trends.Record("college", SharePercent(data.CollegeFreeSlots,
                        data.CollegeStudents + data.CollegeFreeSlots));

                if (updateUniversity)
                    _trends.Record("university", SharePercent(data.UniversityFreeSlots,
                        data.UniversityStudents + data.UniversityFreeSlots));
            }

            bool anyLocalValueUpdated =
                updateUnemployment ||
                updateJobs ||
                updateSchools;

            if (anyLocalValueUpdated || !_hasPublishedData)
            {
                _dataBinding.Update(data);
                _hasPublishedData = true;
            }

            if (recordTrend)
            {
                _trends.RecordReported();
                _trendHistoryBinding.Update(_trends.CreateSnapshot());
            }
        }

        private static float SharePercent(int part, int total)
        {
            if (total <= 0) return 0f;
            float percent = (float)part / total * 100f;
            if (percent < 0f) return 0f;
            if (percent > 100f) return 100f;
            return percent;
        }

        private static bool IsItemHidden(string hiddenItems, string itemId)
        {
            if (string.IsNullOrEmpty(hiddenItems) ||
                string.IsNullOrEmpty(itemId))
            {
                return false;
            }

            return hiddenItems.Contains($"\"{itemId}\"");
        }


        private void SetupJobData()
        {
            _workforceResult = new NativeArray<int>(EmploymentCalculator.WorkforceResultLength, Allocator.Persistent);
            _jobResult = new NativeArray<int>(EmploymentCalculator.JobResultLength, Allocator.Persistent);
            _schoolResult = new NativeArray<int>(EmploymentCalculator.SchoolResultLength, Allocator.Persistent);

            _citizenType = GetComponentTypeHandle<Citizen>(true);
            _healthProblemType = GetComponentTypeHandle<HealthProblem>(true);
            _householdMemberType = GetComponentTypeHandle<HouseholdMember>(true);
            _workerType = GetComponentTypeHandle<Worker>(true);
            _households = GetComponentLookup<Household>(true);
            _movingAways = GetComponentLookup<Game.Agents.MovingAway>(true);
            _workProviderType = GetComponentTypeHandle<WorkProvider>(true);
            _employeeType = GetBufferTypeHandle<Employee>(true);
            _prefabRefType = GetComponentTypeHandle<PrefabRef>(true);
            _efficiencyType = GetBufferTypeHandle<Efficiency>(true);
            _installedUpgradeType = GetBufferTypeHandle<InstalledUpgrade>(true);
            _studentType = GetBufferTypeHandle<Game.Buildings.Student>(true);
            _prefabRefs = GetComponentLookup<PrefabRef>(true);
            _schoolDatas = GetComponentLookup<SchoolData>(true);
        }

        // ECS-Abfragen für Arbeit und Bildung
        private void SetupQueries()
        {
            _potentialWorkforceQuery = GetEntityQuery(new EntityQueryDesc
            {
                All = new[] { ComponentType.ReadOnly<Citizen>() },
                None = new[]
                {
                    ComponentType.ReadOnly<Game.Citizens.Student>(),
                    ComponentType.ReadOnly<Deleted>(),
                    ComponentType.ReadOnly<Temp>()
                }
            });

            _workplaceQuery = GetEntityQuery(new EntityQueryDesc
            {
                All = new[]
                {
                    ComponentType.ReadOnly<WorkProvider>(),
                    ComponentType.ReadOnly<PrefabRef>()
                },
                Any = new[]
                {
                    ComponentType.ReadOnly<PropertyRenter>(),
                    ComponentType.ReadOnly<Building>()
                },
                None = new[]
                {
                    ComponentType.ReadOnly<Temp>(),
                    ComponentType.ReadOnly<Deleted>(),
                    ComponentType.ReadOnly<Game.Objects.UnderConstruction>()
                }
            });

            _schoolQuery = GetEntityQuery(new EntityQueryDesc
            {
                All = new[]
                {
                    ComponentType.ReadOnly<Building>(),
                    ComponentType.ReadOnly<Game.Buildings.School>(),
                    ComponentType.ReadOnly<Game.Buildings.Student>(),
                    ComponentType.ReadOnly<PrefabRef>(),
                    ComponentType.ReadOnly<Efficiency>()
                },
                None = new[]
                {
                    ComponentType.ReadOnly<Deleted>(),
                    ComponentType.ReadOnly<Temp>()
                }
            });
        }
    }
}
