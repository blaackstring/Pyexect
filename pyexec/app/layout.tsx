import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Python Sandbox — Secure Code Execution',
  description:
    'Run Python 3.12 code securely in an isolated Docker + gVisor sandbox. Supports numpy, pandas, and matplotlib. No setup required.',
  keywords: ['Python', 'sandbox', 'code execution', 'online REPL', 'secure', 'gVisor'],
  openGraph: {
    title: 'Python Sandbox',
    description: 'Secure, isolated Python 3.12 code execution in the browser',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
