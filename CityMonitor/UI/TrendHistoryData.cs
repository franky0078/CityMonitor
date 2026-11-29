using Colossal.UI.Binding;

namespace CityMonitor.UI
{
    // Unveränderlicher Schnappschuss aller Verläufe für das Frontend.
    // Jeder Messtakt erzeugt ein neues Objekt, damit die ValueBinding sicher aktualisiert.
    public sealed class TrendHistoryData : IJsonWritable
    {
        public readonly struct Series
        {
            public readonly string Id;
            public readonly float[] Values;

            public Series(string id, float[] values)
            {
                Id = id;
                Values = values;
            }
        }

        public static readonly TrendHistoryData Empty = new TrendHistoryData(0, new Series[0]);

        private readonly int _capacity;
        private readonly Series[] _series;

        public TrendHistoryData(int capacity, Series[] series)
        {
            _capacity = capacity;
            _series = series ?? new Series[0];
        }

        public void Write(IJsonWriter writer)
        {
            writer.TypeBegin("CityMonitor.TrendHistoryData");
            writer.PropertyName("capacity");
            writer.Write(_capacity);

            writer.PropertyName("series");
            writer.ArrayBegin(_series.Length);

            foreach (var series in _series)
            {
                writer.TypeBegin("CityMonitor.TrendSeries");
                writer.PropertyName("id");
                writer.Write(series.Id);

                writer.PropertyName("values");
                var values = series.Values ?? new float[0];
                writer.ArrayBegin(values.Length);

                foreach (var value in values)
                    writer.Write(value);

                writer.ArrayEnd();
                writer.TypeEnd();
            }

            writer.ArrayEnd();
            writer.TypeEnd();
        }
    }
}
