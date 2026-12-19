export interface Surah {
  id: string;
  type: 'sourate';
  number: number;
  name: string;
  arabicName: string;
  reference: string;
  startSurah: number;
  startAyah: number;
  endAyah: number;
  pageStart: number;
  pageEnd: number;
  juzNumber?: number;
  childrenIds: string[];
  verseCount: number;
  revelationType: 'mecquoise' | 'medinoise';
  firstVerseArabic?: string;
}
