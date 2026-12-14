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
          required={required}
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
      {preview && <img className="preview" alt="Выбранное фото" src={preview} />}
      <ErrorBox text={error} />
    </div>
  );
}
