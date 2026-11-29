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
using Unity.Collections;
using Unity.Entities;

namespace CityMonitor
{
    public partial class EmploymentUISystem : UISystemBase
    {
        private const string Group = "cityMonitor";

        private ValueBinding<CityMonitorData> _dataBinding;
        private ValueBinding<string> _uiStateBinding;
        private ValueBinding<int> _layoutRevisionBinding;
        private int _layoutRevision;
        private GetterValueBinding<bool> _showPanelBinding;
        private GetterValueBinding<bool> _luminaNumberFixBinding;
        private GetterValueBinding<int> _buttonLocationBinding;
        private GetterValueBinding<bool> _compactValuesBinding;
        private GetterValueBinding<bool> _detailedTooltipsBinding;
        private GetterValueBinding<bool> _showLabelsBinding;
        private GetterValueBinding<bool> _iconOnlyModeBinding;
        private GetterValueBinding<int> _iconOrientationBinding;
        private GetterValueBinding<int> _iconBarLinesBinding;
        private GetterValueBinding<bool> _iconPositionLockedBinding;
        private GetterValueBinding<bool> _iconVisibilityEditModeBinding;
        private GetterValueBinding<int> _iconBackgroundTransparencyBinding;
        private GetterValueBinding<bool> _iconOpaqueOnHoverBinding;
        private GetterValueBinding<bool> _allIconsOpaqueOnHoverBinding;
        private GetterValueBinding<int> _iconBackgroundDarkeningBinding;
        private GetterValueBinding<int> _iconSizeBinding;
        private GetterValueBinding<int> _iconGapBinding;
        private GetterValueBinding<string> _hiddenIconsBinding;
        private GetterValueBinding<string> _hiddenNormalStatsBinding;
        private GetterValueBinding<string> _iconOrderBinding;
        private GetterValueBinding<int> _unemploymentGreenMaxBinding;
        private GetterValueBinding<int> _unemploymentYellowMaxBinding;
        private GetterValueBinding<int> _homelessGreenMaxBinding;
        private GetterValueBinding<int> _homelessYellowMaxBinding;
        private GetterValueBinding<int> _openJobsYellowMinBinding;
        private GetterValueBinding<int> _openJobsGreenMinBinding;
        private GetterValueBinding<int> _schoolYellowMinBinding;
        private GetterValueBinding<int> _schoolGreenMinBinding;
        private GetterValueBinding<int> _availabilityYellowMinBinding;
        private GetterValueBinding<int> _availabilityGreenMinBinding;
        private GetterValueBinding<int> _trafficYellowMinBinding;
        private GetterValueBinding<int> _trafficGreenMinBinding;
        private GetterValueBinding<int> _fireHazardGreenMaxBinding;
        private GetterValueBinding<int> _fireHazardYellowMaxBinding;
        private GetterValueBinding<int> _crimeRiskGreenMaxBinding;
        private GetterValueBinding<int> _crimeRiskYellowMaxBinding;

        private GetterValueBinding<bool> _showStatusRingBinding;
        private GetterValueBinding<bool> _segmentedStatusRingBinding;
        private GetterValueBinding<bool> _showIconValuesBinding;
        private GetterValueBinding<int> _iconValuePositionBinding;
        private GetterValueBinding<bool> _iconBarBackgroundBinding;
        private GetterValueBinding<bool> _iconBarBlurBinding;
        private GetterValueBinding<int> _iconBarBlurStrengthBinding;
        private GetterValueBinding<int> _iconBarRedBinding;
        private GetterValueBinding<int> _iconBarGreenBinding;
        private GetterValueBinding<int> _iconBarBlueBinding;
        private GetterValueBinding<int> _iconBarTransparencyBinding;
        private GetterValueBinding<bool> _warningOpaqueBinding;
        private GetterValueBinding<bool> _criticalEnlargementBinding;
        private GetterValueBinding<bool> _normalRowReorderBinding;
        private GetterValueBinding<string> _normalRowOrderBinding;

        private EntityQuery _potentialWorkforceQuery;
        private EntityQuery _workplaceQuery;
        private EntityQuery _schoolQuery;

        private float _timer = 0f;

        private float _updateIntervalSeconds = 15f;
        private CityMonitorData _lastData;
        private bool _hasPublishedData;
        private PostInfoviewUISystem _postInfoviewSystem;
        private SimulationSystem _simulationSystem;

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
            AddBinding(_iconBarBlurStrengthBinding = new GetterValueBinding<int>(Group, "iconBarBlurStrength", () => System.Math.Max(0, System.Math.Min(30, Mod.Setting?.IconBarBlurStrength ?? 10))));
            AddBinding(_showStatusRingBinding = new GetterValueBinding<bool>(Group, "showStatusRing", () => Mod.Setting?.ShowStatusRing ?? true));
            AddBinding(_segmentedStatusRingBinding = new GetterValueBinding<bool>(Group, "segmentedStatusRing", () => Mod.Setting?.SegmentedStatusRing ?? false));
            AddBinding(_showIconValuesBinding = new GetterValueBinding<bool>(Group, "showIconValues", () => Mod.Setting?.ShowIconValues ?? false));
            AddBinding(_iconValuePositionBinding = new GetterValueBinding<int>(Group, "iconValuePosition", () => System.Math.Max(0, System.Math.Min(2, (int)(Mod.Setting?.IconValuePosition ?? IconValuePlacement.Below)))));
            AddBinding(_iconBarBackgroundBinding = new GetterValueBinding<bool>(Group, "iconBarBackground", () => Mod.Setting?.IconBarBackground ?? false));
            AddBinding(_iconBarBlurBinding = new GetterValueBinding<bool>(Group, "iconBarBlur", () => Mod.Setting?.IconBarBlur ?? true));
            AddBinding(_iconBarRedBinding = new GetterValueBinding<int>(Group, "iconBarRed", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarRed ?? 25))));
            AddBinding(_iconBarGreenBinding = new GetterValueBinding<int>(Group, "iconBarGreen", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarGreen ?? 43))));
            AddBinding(_iconBarBlueBinding = new GetterValueBinding<int>(Group, "iconBarBlue", () => System.Math.Max(0, System.Math.Min(255, Mod.Setting?.IconBarBlue ?? 57))));
            AddBinding(_iconBarTransparencyBinding = new GetterValueBinding<int>(Group, "iconBarTransparency", () => System.Math.Max(0, System.Math.Min(100, Mod.Setting?.IconBarTransparency ?? 40))));
            AddBinding(_warningOpaqueBinding = new GetterValueBinding<bool>(Group, "warningOpaque", () => Mod.Setting?.WarningOpaque ?? false));
            AddBinding(_criticalEnlargementBinding = new GetterValueBinding<bool>(Group, "criticalEnlargement", () => Mod.Setting?.CriticalEnlargement ?? false));
            AddBinding(_normalRowReorderBinding = new GetterValueBinding<bool>(Group, "normalRowReorder", () => Mod.Setting?.NormalRowReorder ?? false));
            AddBinding(_normalRowOrderBinding = new GetterValueBinding<string>(Group, "normalRowOrder", () => Mod.Setting?.NormalRowOrder ?? "[]"));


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

            AddBinding(_showPanelBinding = new GetterValueBinding<bool>(
                Group, "showPanel", () => Mod.Setting?.ShowPanel ?? true));

            AddBinding(_luminaNumberFixBinding = new GetterValueBinding<bool>(
                Group, "luminaNumberFix", () => Mod.Setting?.LuminaNumberFix ?? false));

            AddBinding(_buttonLocationBinding = new GetterValueBinding<int>(
                Group, "buttonLocation",
                () => (int)(Mod.Setting?.ButtonLocation ?? ModButtonLocation.Standard)));

            AddBinding(_compactValuesBinding = new GetterValueBinding<bool>(
                Group, "compactValues", () => Mod.Setting?.CompactValues ?? false));
            AddBinding(_detailedTooltipsBinding = new GetterValueBinding<bool>(
                Group, "detailedTooltips", () => Mod.Setting?.DetailedTooltips ?? false));

            AddBinding(_showLabelsBinding = new GetterValueBinding<bool>(
                Group, "showLabels", () => Mod.Setting?.ShowLabels ?? false));

            AddBinding(_iconOnlyModeBinding = new GetterValueBinding<bool>(
                Group, "iconOnlyMode", () => Mod.Setting?.IconOnlyMode ?? false));

            AddBinding(_iconOrientationBinding = new GetterValueBinding<int>(
                Group, "iconOrientation",
                () => (int)(Mod.Setting?.IconOrientation ?? IconBarOrientation.Horizontal)));

            AddBinding(_iconBarLinesBinding = new GetterValueBinding<int>(
                Group, "iconBarLines", () => Mod.Setting?.IconBarLines ?? 1));

            AddBinding(_iconPositionLockedBinding = new GetterValueBinding<bool>(
                Group, "iconPositionLocked",
                () => Mod.Setting?.IconPositionLocked ?? false));

            AddBinding(_iconVisibilityEditModeBinding = new GetterValueBinding<bool>(
                Group, "iconVisibilityEditMode",
                () => Mod.Setting?.IconVisibilityEditMode ?? false));

            AddBinding(_iconBackgroundTransparencyBinding = new GetterValueBinding<int>(
                Group, "iconBackgroundTransparency",
                () => ClampPercent(Mod.Setting?.IconBackgroundTransparency ?? 40)));

            AddBinding(_iconOpaqueOnHoverBinding = new GetterValueBinding<bool>(
                Group, "iconOpaqueOnHover",
                () => Mod.Setting?.IconOpaqueOnHover ?? true));

            AddBinding(_allIconsOpaqueOnHoverBinding = new GetterValueBinding<bool>(
                Group, "allIconsOpaqueOnHover",
                () => Mod.Setting?.AllIconsOpaqueOnHover ?? false));

            AddBinding(_iconBackgroundDarkeningBinding = new GetterValueBinding<int>(
                Group, "iconBackgroundDarkening",
                () => ClampPercent(Mod.Setting?.IconBackgroundDarkening ?? 15)));

            AddBinding(_iconSizeBinding = new GetterValueBinding<int>(
                Group, "iconSize",
                () => ClampIconSize(Mod.Setting?.IconSize ?? 30)));

            AddBinding(_iconGapBinding = new GetterValueBinding<int>(
                Group, "iconGap",
                () => ClampIconGap(Mod.Setting?.IconGap ?? 5)));

            AddBinding(_hiddenIconsBinding = new GetterValueBinding<string>(
                Group, "hiddenIcons",
                () => Mod.Setting?.HiddenIcons ?? "[]"));

            AddBinding(_hiddenNormalStatsBinding = new GetterValueBinding<string>(
                Group, "hiddenNormalStats",
                () => Mod.Setting?.HiddenNormalStats ?? "[]"));

            AddBinding(_iconOrderBinding = new GetterValueBinding<string>(
                Group, "iconOrder",
                () => Mod.Setting?.IconOrder ?? "[]"));

            AddBinding(_unemploymentGreenMaxBinding = new GetterValueBinding<int>(
                Group, "unemploymentGreenMax", () => ClampPercent(Mod.Setting?.UnemploymentGreenMax ?? 5)));
            AddBinding(_unemploymentYellowMaxBinding = new GetterValueBinding<int>(
                Group, "unemploymentYellowMax", () => ClampPercent(Mod.Setting?.UnemploymentYellowMax ?? 10)));
            AddBinding(_homelessGreenMaxBinding = new GetterValueBinding<int>(
                Group, "homelessGreenMax", () => ClampPercent(Mod.Setting?.HomelessGreenMax ?? 1)));
            AddBinding(_homelessYellowMaxBinding = new GetterValueBinding<int>(
                Group, "homelessYellowMax", () => ClampPercent(Mod.Setting?.HomelessYellowMax ?? 3)));
            AddBinding(_openJobsYellowMinBinding = new GetterValueBinding<int>(
                Group, "openJobsYellowMin", () => ClampPercent(Mod.Setting?.OpenJobsYellowMin ?? 1)));
            AddBinding(_openJobsGreenMinBinding = new GetterValueBinding<int>(
                Group, "openJobsGreenMin", () => ClampPercent(Mod.Setting?.OpenJobsGreenMin ?? 5)));
            AddBinding(_schoolYellowMinBinding = new GetterValueBinding<int>(
                Group, "schoolYellowMin", () => ClampPercent(Mod.Setting?.SchoolYellowMin ?? 3)));
            AddBinding(_schoolGreenMinBinding = new GetterValueBinding<int>(
                Group, "schoolGreenMin", () => ClampPercent(Mod.Setting?.SchoolGreenMin ?? 10)));
            AddBinding(_availabilityYellowMinBinding = new GetterValueBinding<int>(
                Group, "availabilityYellowMin", () => ClampPercent(Mod.Setting?.AvailabilityYellowMin ?? 40)));
            AddBinding(_availabilityGreenMinBinding = new GetterValueBinding<int>(
                Group, "availabilityGreenMin", () => ClampPercent(Mod.Setting?.AvailabilityGreenMin ?? 60)));
            AddBinding(_trafficYellowMinBinding = new GetterValueBinding<int>(
                Group, "trafficYellowMin", () => ClampPercent(Mod.Setting?.TrafficYellowMin ?? 50)));
            AddBinding(_trafficGreenMinBinding = new GetterValueBinding<int>(
                Group, "trafficGreenMin", () => ClampPercent(Mod.Setting?.TrafficGreenMin ?? 70)));
            AddBinding(_fireHazardGreenMaxBinding = new GetterValueBinding<int>(
                Group, "fireHazardGreenMax", () => ClampPercent(Mod.Setting?.FireHazardGreenMax ?? 33)));
            AddBinding(_fireHazardYellowMaxBinding = new GetterValueBinding<int>(
                Group, "fireHazardYellowMax", () => ClampPercent(Mod.Setting?.FireHazardYellowMax ?? 66)));
            AddBinding(_crimeRiskGreenMaxBinding = new GetterValueBinding<int>(
                Group, "crimeRiskGreenMax", () => ClampPercent(Mod.Setting?.CrimeRiskGreenMax ?? 33)));
            AddBinding(_crimeRiskYellowMaxBinding = new GetterValueBinding<int>(
                Group, "crimeRiskYellowMax", () => ClampPercent(Mod.Setting?.CrimeRiskYellowMax ?? 66)));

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

            if (GameManager.instance.gameMode != GameMode.Game)
                return;

            _timer += SystemAPI.Time.DeltaTime;

            if (_timer < _updateIntervalSeconds)
                return;

            _timer = 0f;
            RefreshPostAvailability();

            bool recordTrend = IsSimulationRunning();
            if (recordTrend && _trendWarmup > 0)
            {
                _trendWarmup--;
                recordTrend = false;
            }

            CalculateAndUpdate(recordTrend);

            if (recordTrend)
            {
                _trends.RecordReported();
                _trendHistoryBinding.Update(_trends.CreateSnapshot());
            }
        }

        private bool IsSimulationRunning() =>
            _simulationSystem == null || _simulationSystem.selectedSpeed > 0f;

        // Neuer Spielstand: Verlauf der vorherigen Stadt verwerfen.
        protected override void OnGamePreload(Colossal.Serialization.Entities.Purpose purpose, GameMode mode)
        {
            base.OnGamePreload(purpose, mode);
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

        private void RefreshSettingsBindings()
        {
            _showStatusRingBinding.Update();
            _segmentedStatusRingBinding.Update();
            _showIconValuesBinding.Update();
            _iconValuePositionBinding.Update();
            _iconBarBackgroundBinding.Update();
            _iconBarBlurBinding.Update();
            _iconBarBlurStrengthBinding.Update();
            _iconBarRedBinding.Update();
            _iconBarGreenBinding.Update();
            _iconBarBlueBinding.Update();
            _iconBarTransparencyBinding.Update();
            _warningOpaqueBinding.Update();
            _criticalEnlargementBinding.Update();
            _normalRowReorderBinding.Update();
            _normalRowOrderBinding.Update();
            _showPanelBinding.Update();
            _luminaNumberFixBinding.Update();
            _buttonLocationBinding.Update();
            _compactValuesBinding.Update();
            _detailedTooltipsBinding.Update();
            _showLabelsBinding.Update();
            _iconOnlyModeBinding.Update();
            _iconOrientationBinding.Update();
            _iconBarLinesBinding.Update();
            _iconPositionLockedBinding.Update();
            _iconVisibilityEditModeBinding.Update();
            _iconBackgroundTransparencyBinding.Update();
            _iconOpaqueOnHoverBinding.Update();
            _allIconsOpaqueOnHoverBinding.Update();
            _iconBackgroundDarkeningBinding.Update();
            _iconSizeBinding.Update();
            _iconGapBinding.Update();
            _hiddenIconsBinding.Update();
            _hiddenNormalStatsBinding.Update();
            _iconOrderBinding.Update();
            _unemploymentGreenMaxBinding.Update();
            _unemploymentYellowMaxBinding.Update();
            _homelessGreenMaxBinding.Update();
            _homelessYellowMaxBinding.Update();
            _openJobsYellowMinBinding.Update();
            _openJobsGreenMinBinding.Update();
            _schoolYellowMinBinding.Update();
            _schoolGreenMinBinding.Update();
            _availabilityYellowMinBinding.Update();
            _availabilityGreenMinBinding.Update();
            _trafficYellowMinBinding.Update();
            _trafficGreenMinBinding.Update();
            _fireHazardGreenMaxBinding.Update();
            _fireHazardYellowMaxBinding.Update();
            _crimeRiskGreenMaxBinding.Update();
            _crimeRiskYellowMaxBinding.Update();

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

        // Nur sichtbare lokale Kennzahlen neu berechnen
        private void CalculateAndUpdate(bool recordTrend)
        {
            bool iconOnlyMode = Mod.Setting?.IconOnlyMode == true;
            bool normalEditMode =
                !iconOnlyMode &&
                Mod.Setting?.IconVisibilityEditMode == true;

            bool optimizeHiddenItems = !normalEditMode;
            string hiddenItems = iconOnlyMode
                ? Mod.Setting?.HiddenIcons ?? "[]"
                : Mod.Setting?.HiddenNormalStats ?? "[]";

            bool updateUnemployment =
                !optimizeHiddenItems ||
                (iconOnlyMode
                    ? !IsItemHidden(hiddenItems, "unemployment")
                    : !IsItemHidden(hiddenItems, "unemployed") ||
                      !IsItemHidden(hiddenItems, "unemployment"));

            bool updateJobs =
                !optimizeHiddenItems ||
                !IsItemHidden(hiddenItems, "jobs");

            bool updateElementary =
                !optimizeHiddenItems ||
                !IsItemHidden(hiddenItems, "elementary");

            bool updateHighSchool =
                !optimizeHiddenItems ||
                !IsItemHidden(hiddenItems, "highschool");

            bool updateCollege =
                !optimizeHiddenItems ||
                !IsItemHidden(hiddenItems, "college");

            bool updateUniversity =
                !optimizeHiddenItems ||
                !IsItemHidden(hiddenItems, "university");

            bool updateSchools =
                updateElementary ||
                updateHighSchool ||
                updateCollege ||
                updateUniversity;

            CityMonitorData data = _lastData;

            if (updateUnemployment)
            {
                using var allCitizens =
                    _potentialWorkforceQuery.ToEntityArray(Allocator.Temp);

                var wf = EmploymentCalculator.CalculateWorkforce(
                    allCitizens,
                    EntityManager);

                data.UnemployedCount = wf.TotalUnemployed;
                data.UnemploymentRate = wf.TotalWorkforce > 0
                    ? (float)wf.TotalUnemployed / wf.TotalWorkforce * 100f
                    : 0f;
            }

            if (updateJobs)
            {
                using var workplaces =
                    _workplaceQuery.ToEntityArray(Allocator.Temp);

                var jobs = EmploymentCalculator.CalculateJobData(
                    workplaces,
                    EntityManager);

                data.OpenJobs = jobs.OpenSlots;
                data.TotalJobSlots = jobs.TotalCapacity;
            }

            if (updateSchools)
            {
                using var schoolEntities =
                    _schoolQuery.ToEntityArray(Allocator.Temp);

                var prefabRefs =
                    SystemAPI.GetComponentLookup<PrefabRef>(true);
                var schoolData =
                    SystemAPI.GetComponentLookup<SchoolData>(true);

                var schools = EmploymentCalculator.CalculateSchoolData(
                    schoolEntities,
                    EntityManager,
                    ref prefabRefs,
                    ref schoolData);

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
