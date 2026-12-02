import type { Metadata } from 'next';
import './globals.css';
import 'katex/dist/katex.min.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { AppProvider } from '@/components/AppProvider';

export const metadata: Metadata = {
  title: 'GatePharma | Simple, High-Yield Pharmacy MCQ Preparation',
  description: 'Clean, distraction-free MCQ preparation platform for GPAT, NIPER, Drug Inspector, and GATE Pharmacy aspirants.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <AppProvider><div id="app-shell" className="min-h-screen flex flex-col"><Navbar />
        <main className="flex-1">{children}</main>
        <Footer /></div></AppProvider>
      </body>
    </html>
  );
}
