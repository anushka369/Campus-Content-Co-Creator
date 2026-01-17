import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { NetworkStatusBanner } from '@/components/ui/NetworkStatusBanner';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Campus Content Co-Creator',
  description: 'AI-powered content creation platform for college clubs and campus teams',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <ErrorBoundary>
          <NetworkStatusBanner />
          <div id="root">
            {children}
          </div>
        </ErrorBoundary>
      </body>
    </html>
  );
}