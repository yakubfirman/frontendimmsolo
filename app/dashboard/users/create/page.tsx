'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function CreateUser() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [availableRoles, setAvailableRoles] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'komisariat',
  });

  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const res = await api.get('/roles');
        if (res.data?.data?.roles) {
          setAvailableRoles(res.data.data.roles);
        }
      } catch (err) {
        console.error('Gagal memuat roles', err);
      }
    };
    fetchRoles();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const response = await api.post('/users', formData);
      const komisariatId = response.data?.data?.komisariat_id;
      toast.success(komisariatId ? `Pengguna dibuat. ID Komisariat: ${komisariatId}` : 'Pengguna berhasil ditambahkan');
      router.push('/dashboard/users');
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || 'Gagal menyimpan pengguna');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/users">
          <Button variant="outline" size="sm" className="h-9 w-9 p-0 rounded-sm">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[#0f172a]" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
            Tambah Pengguna
          </h1>
          <p className="text-[#0f172a]/70 text-sm mt-1">Buat akun untuk pengelola website.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="border-[#0f172a]/10 shadow-sm">
          <CardContent className="p-6 space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-[#0f172a]/90">Nama Lengkap</label>
              <input 
                type="text" 
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                className="w-full bg-white border border-[#0f172a]/10 rounded-sm px-4 py-2.5 text-[#0f172a] focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] transition-colors"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-[#0f172a]/90">Username</label>
                <span className="text-xs text-slate-400">Opsional (dibuat otomatis jika kosong)</span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-mono">@</span>
                <input 
                  type="text" 
                  name="username"
                  placeholder="contoh: kader_solo"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full bg-white border border-[#0f172a]/10 rounded-sm pl-8 pr-4 py-2.5 text-[#0f172a] focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] transition-colors font-mono text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[#0f172a]/90">Alamat Email</label>
              <input 
                type="email" 
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="w-full bg-white border border-[#0f172a]/10 rounded-sm px-4 py-2.5 text-[#0f172a] focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[#0f172a]/90">Password</label>
              <input 
                type="password" 
                name="password"
                required
                minLength={8}
                value={formData.password}
                onChange={handleChange}
                className="w-full bg-white border border-[#0f172a]/10 rounded-sm px-4 py-2.5 text-[#0f172a] focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[#0f172a]/90">Hak Akses (Role)</label>
              <select 
                name="role"
                required
                value={formData.role}
                onChange={handleChange}
                className="w-full bg-white border border-[#0f172a]/10 rounded-sm px-4 py-2.5 text-[#0f172a] focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] transition-colors capitalize"
              >
                {availableRoles.length > 0 ? (
                  availableRoles.map((r: any) => (
                    <option key={r.id} value={r.name}>
                      {r.name.replace(/-/g, ' ')} {r.name === 'super-admin' ? '(Akses Penuh)' : ''}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="komisariat">Komisariat (Kontributor Lokal)</option>
                    <option value="bidang">Bidang (Cabang)</option>
                    <option value="upp">UPP (Cabang)</option>
                    <option value="admin">Admin (Pengelola Konten)</option>
                    <option value="super-admin">Super Admin (Akses Penuh)</option>
                  </>
                )}
              </select>
              {formData.role === 'komisariat' && (
                <p className="text-xs text-slate-500">ID Komisariat 8 digit akan dibuat otomatis untuk akun ini.</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#0f172a]/5">
              <Link href="/dashboard/users">
                <Button type="button" variant="outline" className="rounded-sm px-6">
                  Batal
                </Button>
              </Link>
              <Button type="submit" disabled={isLoading} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-sm px-6 shadow-md">
                {isLoading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Save className="w-5 h-5 mr-2" />}
                {isLoading ? 'Menyimpan...' : 'Simpan Akun'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
