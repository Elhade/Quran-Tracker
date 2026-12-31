'use client';
import AppShell, { PageTitle } from '@/components/AppShell';
import AuthGate from '@/components/AuthGate';
import TeachersPanel from '@/components/TeachersPanel';

export default function MesProfsPage() {
  return (
    <AppShell>
      <PageTitle sub="Les profs qui t’aident à corriger tes pages">Mes profs</PageTitle>
      <AuthGate why="Le partage avec un prof exige un compte : crée-le, puis saisis le code d’invitation."><TeachersPanel /></AuthGate>
    </AppShell>
  );
}
