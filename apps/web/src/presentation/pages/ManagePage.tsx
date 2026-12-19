import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { ManageScreen } from "@/presentation/components/organisms/ManageScreen";

export default function ManagePage() {
  return (
    <ConductorGate>
      <ManageScreen />
    </ConductorGate>
  );
}
