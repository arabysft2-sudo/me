import React from 'react';
import { Composition } from 'remotion';
import { FilmPlayer, FilmProps } from './Film';
import { FILMS } from './films';
import jobJson from './job.json';

// One 9x16 composition, 30 fps, exactly floor(voice duration x 30) frames (job.frames, set by prepare.py).
export const RemotionRoot: React.FC = () => (
  <>
    {FILMS.map((f) => (
      <Composition
        key={f.id}
        id={f.id}
        component={FilmPlayer}
        durationInFrames={(jobJson as { frames: number }).frames}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ film: f.id, quality: 0, scale: 1, captions: true, audio: false } as FilmProps}
      />
    ))}
  </>
);
