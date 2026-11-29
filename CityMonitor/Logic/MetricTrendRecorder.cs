using System.Collections.Generic;
using CityMonitor.UI;

namespace CityMonitor.Logic
{
    // Fester Ringpuffer für die letzten Messungen eines einzelnen Werts.
    internal sealed class MetricRingBuffer
    {
        private readonly float[] _values;
        private int _next;
        private int _count;

        public MetricRingBuffer(int capacity)
        {
            _values = new float[capacity];
        }

        public int Count => _count;

        public void Add(float value)
        {
            _values[_next] = value;
            _next = (_next + 1) % _values.Length;

            if (_count < _values.Length)
                _count++;
        }

        // Liefert die Messungen in zeitlicher Reihenfolge, älteste zuerst.
        public float[] ToArray()
        {
            var result = new float[_count];
            int start = (_next - _count + _values.Length) % _values.Length;

            for (int i = 0; i < _count; i++)
                result[i] = _values[(start + i) % _values.Length];

            return result;
        }
    }

    // Sammelt pro Kennzahl die letzten Messungen für Trendpfeil und Verlaufskurve.
    // Eigene C#-Werte werden direkt aufgezeichnet; Werte aus den Vanilla-Bindings
    // meldet das Frontend, aufgezeichnet werden sie aber im selben Messtakt.
    internal sealed class MetricTrendRecorder
    {
        public const int Capacity = 30;

        private const int MaxSeries = 64;
        private const int MaxIdLength = 32;

        // Diese Werte berechnet das System selbst; Meldungen dafür werden ignoriert.
        private static readonly HashSet<string> BackendIds = new HashSet<string>
        {
            "unemployment", "unemployed", "jobs",
            "elementary", "highschool", "college", "university",
        };

        private readonly Dictionary<string, MetricRingBuffer> _history =
            new Dictionary<string, MetricRingBuffer>();

        private readonly Dictionary<string, float> _reported =
            new Dictionary<string, float>();

        // Aktueller Frontend-Wert; wird erst beim nächsten Messtakt übernommen.
        public void Report(string id, float value)
        {
            if (!IsValidId(id) || BackendIds.Contains(id) || !IsFinite(value))
                return;

            if (!_reported.ContainsKey(id) && _reported.Count >= MaxSeries)
                return;

            _reported[id] = value;
        }

        // Das Frontend zeigt den Wert nicht mehr an; der bisherige Verlauf bleibt erhalten.
        public void StopReporting(string id)
        {
            if (id != null)
                _reported.Remove(id);
        }

        public void Record(string id, float value)
        {
            if (!IsValidId(id) || !IsFinite(value))
                return;

            if (!_history.TryGetValue(id, out var buffer))
            {
                if (_history.Count >= MaxSeries)
                    return;

                buffer = new MetricRingBuffer(Capacity);
                _history.Add(id, buffer);
            }

            buffer.Add(value);
        }

        public void RecordReported()
        {
            foreach (var entry in _reported)
                Record(entry.Key, entry.Value);
        }

        public void Clear()
        {
            _history.Clear();
            _reported.Clear();
        }

        public TrendHistoryData CreateSnapshot()
        {
            var series = new List<TrendHistoryData.Series>(_history.Count);

            foreach (var entry in _history)
            {
                if (entry.Value.Count > 0)
                    series.Add(new TrendHistoryData.Series(entry.Key, entry.Value.ToArray()));
            }

            return new TrendHistoryData(Capacity, series.ToArray());
        }

        private static bool IsValidId(string id) =>
            !string.IsNullOrEmpty(id) && id.Length <= MaxIdLength;

        private static bool IsFinite(float value) =>
            !float.IsNaN(value) && !float.IsInfinity(value);
    }
}
