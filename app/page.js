import fs from 'fs';
import path from 'path';
import CafeList from './components/CafeList';

function loadCafes() {
  const filePath = path.join(process.cwd(), 'data', 'cafes.json');
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export default function Home() {
  const cafes = loadCafes();

  return (
    <main className="container" style={{ paddingTop: 0, paddingBottom: 40 }}>
      <header className="header">
        <div className="header-inner">
          <h1>Kohvikud & Restoranid</h1>
          <span className="header-sub">Haapsalu · Harjumaa · Raplamaa · Pärnumaa</span>
        </div>
      </header>

      <CafeList cafes={cafes} />
    </main>
  );
}
