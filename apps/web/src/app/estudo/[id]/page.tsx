import { TelaEstudo } from "@/presentation/components/estudo/TelaEstudo";

export default async function EstudoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TelaEstudo musicaId={id} />;
}
