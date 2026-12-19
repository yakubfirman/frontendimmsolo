export interface User {
  id: number;
  name: string;
  username?: string | null;
  email: string;
  komisariat_id: number | null;
  bidang_id: number | null;
  profile_photo_path: string | null;
  is_active: boolean;
  roles: Role[];
  all_permissions?: string[];
  denied_permissions?: string[];
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: number;
  name: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
}

export interface Blog {
  id: number;
  user_id: number;
  category_id: number;
  title: string;
  slug: string;
  excerpt: string;
  published_at: string | null;
  content: string;
  featured_image: string | null;
  status: 'draft' | 'published' | 'archived';
  review_status?: 'pending' | 'approved' | 'rejected';
  review_note?: string | null;
  views_count: number;
  meta_title: string | null;
  meta_description: string | null;
  keywords: string | null;
  created_at: string;
  updated_at: string;
  user?: User;
  category?: Category;
}

export interface Event {
  id: number;
  title: string;
  slug: string;
  description: string;
  location: string;
  event_date: string;
  registration_link: string | null;
  banner_image: string | null;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  meta_title: string | null;
  meta_description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Struktural {
  id: number;
  name: string;
  jabatan: string;
  periode: string;
  kelompok_bidang?: string | null;
  kategori?: string | null;
  urutan: number;
  foto: string | null;
  instagram_url: string | null;
  social_media?: { icon: string; url: string; }[] | null;
  created_at: string;
}

export interface Lembaga {
  id: number;
  name: string;
  slug: string;
  tipe: 'komisariat' | 'lso' | 'lembaga';
  sejarah: string | null;
  visi_misi: string | null;
  logo: string | null;
  website_url: string | null;
  created_at: string;
}

export interface Setting {
  id: number;
  key: string;
  value: string | null;
}

export type PresensiMode = 'self' | 'scan' | 'both';
export type PresensiKehadiranStatus = 'hadir' | 'telat' | 'izin' | 'tidak_hadir';
export type PresensiKehadiranMethod = 'self' | 'scan' | 'manual';

export type PresensiFieldType = 'text' | 'email' | 'phone' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox';

/** Satu pertanyaan di form isian presensi (disimpan di presensis.form_fields). */
export interface PresensiFormField {
  key: string;
  label: string;
  type: PresensiFieldType;
  required: boolean;
  options?: string[] | null;
}

/** Sesi dalam satu kegiatan (mis. "Sesi 1", "Penutupan"); peserta sama. */
export interface PresensiSesi {
  id: number;
  presensi_id: number;
  name: string;
  starts_at: string | null;
  ends_at: string | null;
  is_open: boolean;
  position: number;
  scan_token: string;
  hadir_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Presensi {
  id: number;
  user_id: number | null;
  event_id: number | null;
  title: string;
  slug: string;
  description: string | null;
  location: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_open: boolean;
  mode: PresensiMode;
  event_token: string | null;
  form_fields: PresensiFormField[] | null;
  late_after_minutes: number | null;
  allow_manual_add: boolean;
  enforce_device_limit?: boolean;
  meta_title: string | null;
  meta_description: string | null;
  created_at: string;
  updated_at: string;
  user?: { id: number; name: string };
  event?: { id: number; title: string } | null;
  sesis?: PresensiSesi[];
  pesertas_count?: number;
  kehadirans_count?: number;
}

export interface PresensiStats {
  total_peserta: number;
  hadir: number;
  telat: number;
  izin: number;
  belum_hadir: number;
  persen_hadir: number;
}

export interface PresensiPeserta {
  id: number;
  presensi_id: number;
  kode: string | null;
  nama: string;
  email: string | null;
  phone: string | null;
  asal: string | null;
  token: string;
  meta: Record<string, unknown> | null;
  form_data?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  kehadiran?: PresensiKehadiran | null;
}

export interface PresensiKehadiran {
  id: number;
  presensi_id: number;
  presensi_peserta_id: number;
  presensi_sesi_id: number | null;
  status: PresensiKehadiranStatus;
  method: PresensiKehadiranMethod;
  checked_at: string;
  /**
   * Berisi ID petugas, tetapi menjadi objek {id, name} bila backend memuat
   * relasi checkedBy (nama relasi & kolom sama di JSON).
   */
  checked_by: number | { id: number; name: string } | null;
  ip?: string | null;
  note: string | null;
  peserta?: { id: number; nama: string; kode: string | null; email: string | null; asal: string | null };
  sesi?: { id: number; name: string } | null;
}

/** Satu baris riwayat perubahan kehadiran (audit trail). */
export interface PresensiKehadiranLog {
  id: number;
  presensi_id: number;
  presensi_kehadiran_id: number | null;
  presensi_peserta_id: number | null;
  presensi_sesi_id: number | null;
  action: 'created' | 'updated' | 'deleted';
  status_before: PresensiKehadiranStatus | null;
  status_after: PresensiKehadiranStatus | null;
  method: PresensiKehadiranMethod | null;
  note: string | null;
  changed_by: number | null;
  changed_by_name: string | null;
  created_at: string;
  peserta?: { id: number; nama: string; kode: string | null } | null;
  sesi?: { id: number; name: string } | null;
}

/** Data dari GET /presensi/{id}/export. */
export interface PresensiExportRow {
  kode: string | null;
  nama: string;
  email: string | null;
  phone: string | null;
  asal: string | null;
  form_data: Record<string, unknown> | null;
  sesi: string | null;
  status: PresensiKehadiranStatus | 'belum';
  method: PresensiKehadiranMethod | null;
  checked_at: string | null;
  checked_by: string | null;
  note: string | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}
