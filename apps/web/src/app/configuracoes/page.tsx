import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { SettingsScreen } from "@/client/presentation/components/organisms/SettingsScreen";

export default function SettingsPage() {
  return (
    <ConductorGate>
      <SettingsScreen />
    </ConductorGate>
  );
}
