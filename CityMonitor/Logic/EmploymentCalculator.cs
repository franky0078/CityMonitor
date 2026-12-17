using Game.Agents;
using Game.Buildings;
using Game.Citizens;
using Game.Common;
using Game.Companies;
using Game.Economy;
using Game.Prefabs;
using Game.Simulation;

using System;
using Unity.Burst;
using Unity.Burst.Intrinsics;
using Unity.Collections;
using Unity.Entities;

namespace CityMonitor.Logic
{
    public static class EmploymentCalculator
    {
        // Ergebnis-Indizes der Burst-Jobs
        public const int WorkforceWorkers = 0;
        public const int WorkforceUnemployed = 1;
        public const int WorkforceResultLength = 2;

        public const int JobCapacity = 0;
        public const int JobOccupied = 1;
        public const int JobResultLength = 2;

        public const int SchoolResultLength = 8; // je Stufe 1–4: Kapazität (2n), Schüler (2n+1)

        public struct WorkforceData
        {
            public int TotalWorkers;
            public int TotalUnemployed;
            public int TotalWorkforce => TotalWorkers + TotalUnemployed;
        }

        public struct JobData
        {
            public int TotalCapacity;
            public int TotalOccupied;
            public int OpenSlots => Math.Max(0, TotalCapacity - TotalOccupied);
        }

        public struct SchoolDataResult
        {
            public int ElementaryCapacity;
            public int HighSchoolCapacity;
            public int CollegeCapacity;
            public int UniversityCapacity;

            public int ElementaryStudents;
            public int HighSchoolStudents;
            public int CollegeStudents;
            public int UniversityStudents;
        }

        public static WorkforceData ReadWorkforce(NativeArray<int> r) => new WorkforceData
        {
            TotalWorkers = r[WorkforceWorkers],
            TotalUnemployed = r[WorkforceUnemployed],
        };

        public static JobData ReadJobs(NativeArray<int> r) => new JobData
        {
            TotalCapacity = r[JobCapacity],
            TotalOccupied = r[JobOccupied],
        };

        public static SchoolDataResult ReadSchools(NativeArray<int> r) => new SchoolDataResult
        {
            ElementaryCapacity = r[0],
            ElementaryStudents = r[1],
            HighSchoolCapacity = r[2],
            HighSchoolStudents = r[3],
            CollegeCapacity = r[4],
            CollegeStudents = r[5],
            UniversityCapacity = r[6],
            UniversityStudents = r[7],
        };

        // Arbeitslosigkeit nach Einwohnerstatus (Erwachsene/Jugendliche, eingezogen, lebend)
        [BurstCompile]
        public struct WorkforceJob : IJobChunk
        {
            [ReadOnly] public ComponentTypeHandle<Citizen> CitizenType;
            [ReadOnly] public ComponentTypeHandle<HealthProblem> HealthProblemType;
            [ReadOnly] public ComponentTypeHandle<HouseholdMember> HouseholdMemberType;
            [ReadOnly] public ComponentTypeHandle<Worker> WorkerType;
            [ReadOnly] public ComponentLookup<Household> Households;
            [ReadOnly] public ComponentLookup<MovingAway> MovingAways;
            public NativeArray<int> Result;

            public void Execute(in ArchetypeChunk chunk, int unfilteredChunkIndex, bool useEnabledMask, in v128 chunkEnabledMask)
            {
                if (!chunk.Has(ref HouseholdMemberType))
                    return;

                NativeArray<Citizen> citizens = chunk.GetNativeArray(ref CitizenType);
                NativeArray<HouseholdMember> members = chunk.GetNativeArray(ref HouseholdMemberType);
                bool hasHealth = chunk.Has(ref HealthProblemType);
                NativeArray<HealthProblem> health = hasHealth ? chunk.GetNativeArray(ref HealthProblemType) : default;
                bool isWorkerChunk = chunk.Has(ref WorkerType);

                int workers = 0;
                int unemployed = 0;
                var it = new ChunkEntityEnumerator(useEnabledMask, chunkEnabledMask, chunk.Count);
                while (it.NextEntityIndex(out int i))
                {
                    Citizen citizen = citizens[i];
                    CitizenAge age = citizen.GetAge();
                    if (age == CitizenAge.Child || age == CitizenAge.Elderly) continue;
                    if ((citizen.m_State & (CitizenFlags.Tourist | CitizenFlags.Commuter)) != 0) continue;
                    if (hasHealth && (health[i].m_Flags & HealthProblemFlags.Dead) != 0) continue;

                    Entity household = members[i].m_Household;
                    if (!Households.TryGetComponent(household, out Household data)) continue;
                    if ((data.m_Flags & HouseholdFlags.MovedIn) == 0) continue;
                    if (MovingAways.HasComponent(household)) continue;

                    if (isWorkerChunk) workers++;
                    else unemployed++;
                }

                Result[WorkforceWorkers] += workers;
                Result[WorkforceUnemployed] += unemployed;
            }
        }

        // Arbeitsplätze aus WorkProvider-Daten und Employee-Puffern
        [BurstCompile]
        public struct JobsJob : IJobChunk
        {
            [ReadOnly] public ComponentTypeHandle<WorkProvider> WorkProviderType;
            [ReadOnly] public BufferTypeHandle<Employee> EmployeeType;
            public NativeArray<int> Result;

            public void Execute(in ArchetypeChunk chunk, int unfilteredChunkIndex, bool useEnabledMask, in v128 chunkEnabledMask)
            {
                NativeArray<WorkProvider> providers = chunk.GetNativeArray(ref WorkProviderType);
                bool hasEmployees = chunk.Has(ref EmployeeType);
                BufferAccessor<Employee> employees = hasEmployees ? chunk.GetBufferAccessor(ref EmployeeType) : default;

                int capacity = 0;
                int occupied = 0;
                var it = new ChunkEntityEnumerator(useEnabledMask, chunkEnabledMask, chunk.Count);
                while (it.NextEntityIndex(out int i))
                {
                    capacity += providers[i].m_MaxWorkers;
                    if (hasEmployees) occupied += employees[i].Length;
                }

                Result[JobCapacity] += capacity;
                Result[JobOccupied] += occupied;
            }
        }

        // Schulkapazitäten (inkl. Ausbauten) und Belegung aktiver Schulen
        [BurstCompile]
        public struct SchoolsJob : IJobChunk
        {
            [ReadOnly] public ComponentTypeHandle<PrefabRef> PrefabRefType;
            [ReadOnly] public BufferTypeHandle<Efficiency> EfficiencyType;
            [ReadOnly] public BufferTypeHandle<InstalledUpgrade> InstalledUpgradeType;
            [ReadOnly] public BufferTypeHandle<Game.Buildings.Student> StudentType;
            [ReadOnly] public ComponentLookup<PrefabRef> PrefabRefs;
            [ReadOnly] public ComponentLookup<SchoolData> SchoolDatas;
            public NativeArray<int> Result;

            public void Execute(in ArchetypeChunk chunk, int unfilteredChunkIndex, bool useEnabledMask, in v128 chunkEnabledMask)
            {
                NativeArray<PrefabRef> prefabs = chunk.GetNativeArray(ref PrefabRefType);
                BufferAccessor<Efficiency> efficiencies = chunk.GetBufferAccessor(ref EfficiencyType);
                BufferAccessor<Game.Buildings.Student> students = chunk.GetBufferAccessor(ref StudentType);
                bool hasUpgrades = chunk.Has(ref InstalledUpgradeType);
                BufferAccessor<InstalledUpgrade> upgrades = hasUpgrades ? chunk.GetBufferAccessor(ref InstalledUpgradeType) : default;

                var it = new ChunkEntityEnumerator(useEnabledMask, chunkEnabledMask, chunk.Count);
                while (it.NextEntityIndex(out int i))
                {
                    if (BuildingUtils.GetEfficiency(efficiencies[i]) == 0f) continue;
                    if (!SchoolDatas.TryGetComponent(prefabs[i].m_Prefab, out SchoolData schoolData)) continue;

                    if (hasUpgrades)
                        UpgradeUtils.CombineStats(ref schoolData, upgrades[i], ref PrefabRefs, ref SchoolDatas);

                    int level = (int)schoolData.m_EducationLevel;
                    if (level < 1 || level > 4) continue;

                    int slot = (level - 1) * 2;
                    Result[slot] += schoolData.m_StudentCapacity;
                    Result[slot + 1] += students[i].Length;
                }
            }
        }

        public static string GetColorForValue(int capacity, int current) => (capacity - current < 0) ? "#ff6b6b" : "#51cf66";
        public static int CalculateFreeSchoolSlots(int capacity, int students) => Math.Max(0, capacity - students);
    }
}
