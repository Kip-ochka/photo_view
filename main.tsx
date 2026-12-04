import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';

import samplePhotoOne from './assets/sample-1.jpg?inline';
import samplePhotoTwo from './assets/sample-2.jpg?inline';
import PhotoViewer from './index';

const sampleImages = [samplePhotoOne, samplePhotoTwo];

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Не удалось прочитать изображение'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function App() {
  const [images, setImages] = useState(sampleImages);
  const [selection, setSelection] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (files.length === 0) return;

    setIsLoading(true);
    setError('');
    try {
      setImages(await Promise.all(files.map(readImage)));
      setSelection((previous) => previous + 1);
    } catch {
      setError('Не удалось прочитать выбранные изображения.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 960, margin: '24px auto', padding: '0 12px', fontFamily: 'system-ui, sans-serif' }}>
      <label>
        Открыть изображения
        <input type="file" accept="image/*" multiple onChange={handleFiles} disabled={isLoading} />
      </label>
      {error && <p role="alert">{error}</p>}
      {images.length > 0 && (
        <div style={{ height: 'min(70vh, 546px)', marginTop: 16 }}>
          <PhotoViewer key={selection} images={images} />
        </div>
      )}
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Элемент для запуска приложения отсутствует');

createRoot(root).render(<App />);
