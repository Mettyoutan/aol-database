import type { Metadata } from 'next';
import { Golos_Text, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const golosText = Golos_Text({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-golos',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Nusantara Cargo — Pencarian Rute & Visualisasi Kargo 3D',
  description:
    'Temukan rute kargo domestik Indonesia di peta interaktif, bandingkan estimasi tarif lintas carrier, dan simulasikan muatan kontainer 3D secara akurat.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${golosText.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#f8fafc] text-[#182534] antialiased">
        {children}
      </body>
    </html>
  );
}
