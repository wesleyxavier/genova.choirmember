import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { SettingsScreen } from "@/presentation/components/organisms/SettingsScreen";

export default function SettingsPage() {
  return (
    <ConductorGate>
      <SettingsScreen />
    </ConductorGate>
  );
}
