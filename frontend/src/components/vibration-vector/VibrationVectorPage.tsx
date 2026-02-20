import FrequencyDomainCard from "./FrequencyDomainCard";

export default function VibrationVectorPage() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <FrequencyDomainCard freqUnit="hz" title="Hz Domain" />
      <FrequencyDomainCard freqUnit="cpm" title="CPM Domain" />
    </div>
  );
}
