import './globals.css';

export const metadata = {
  title: 'Kohvikud & Restoranid',
  description: 'Kohvikud, restoranid ja baarid Eestis',
};

export default function RootLayout({ children }) {
  return (
    <html lang="et">
      <body>{children}</body>
    </html>
  );
}
