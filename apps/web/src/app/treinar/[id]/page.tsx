import { TelaTreinar } from "@/presentation/components/treinar/TelaTreinar";

export default async function TreinarMusicaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TelaTreinar musicaId={id} />;
}
