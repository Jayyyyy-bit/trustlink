// app/admin/_layout.tsx
// Every admin page except the sign-in sits inside the sidebar shell.
import { Slot, usePathname } from 'expo-router';
import AdminShell from '../../features/admin/AdminShell';

export default function AdminLayout() {
  const pathname = usePathname();
  if (pathname === '/admin/login') return <Slot />;
  return (
    <AdminShell>
      <Slot />
    </AdminShell>
  );
}
