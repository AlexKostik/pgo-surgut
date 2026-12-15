import crossing from '../images/crossing.jpg';
import React, { useState } from 'react';
import { Icon, ErrorBox } from './UI.jsx';
import { compress } from '../api.js';
export function Photo({ required = false, onChange }) {
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  return (
    <div>
      <label className="photo">
        <Icon name="Camera" />
        {preview ? 'Заменить фото' : required ? 'Фото результата' : 'Добавить фото'}
        {!required && !preview && <small>необязательно</small>}
        <input
          required={required && !preview}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const input = e.target;
            setError('');
            onChange(null);
            setPreview('');
            try {
              const value = await compress(input.files[0]);
              setPreview(value);
              onChange(value);
            } catch (err) {
              input.value = '';
              setError(err.message);
            }
          }}
        />
      </label>
      <button
        type="button"
        className="link"
        onClick={async () => {
          try {
            const image = new Image();
            image.src = crossing;
            await image.decode();
            const canvas = document.createElement('canvas');
            const w = (canvas.width = image.width / 2),
              h = (canvas.height = image.height);
            canvas.getContext('2d').drawImage(image, required ? w : 0, 0, w, h, 0, 0, w, h);
            const value = canvas.toDataURL('image/jpeg', 0.72);
            setError('');
            setPreview(value);
            onChange(value);
          } catch {
            setError('Не удалось открыть пример. Выберите файл.');
          }
        }}
      >
        {required ? 'Пример после уборки' : 'Пример до уборки'}
      </button>
      {preview && <img className="preview" alt="Выбранное фото" src={preview} />}
      <ErrorBox text={error} />
    </div>
  );
}
