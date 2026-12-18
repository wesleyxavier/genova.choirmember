import { ConductorGate } from "@/client/presentation/components/organisms/ConductorGate";
import { ManageScreen } from "@/client/presentation/components/organisms/ManageScreen";

export default function ManagePage() {
  return (
    <ConductorGate>
      <ManageScreen />
    </ConductorGate>
  );
}
