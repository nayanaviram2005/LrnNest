import { useState } from 'react';
import { fxEnabled, play, setFxEnabled } from '../lib/fx';
import { isDark, setDark } from '../lib/theme';
import { Sprite } from './PixelArt';

const style = 'cursor-target flex h-9 w-9 items-center justify-center border border-gray-300 text-gray-700 hover:bg-gray-100';

export default function Toggles() {
  const [dark, setDarkState] = useState(isDark);
  const [fx, setFx] = useState(fxEnabled);

  const toggleDark = () => {
    setDark(!dark);
    setDarkState(!dark);
    play('click');
  };
  const toggleFx = () => {
    setFxEnabled(!fx);
    setFx(!fx);
    play('coin'); // silent when just switched off
  };

  return (
    <>
      <button type="button" className={style} onClick={toggleDark} aria-pressed={dark} aria-label="Dark mode" title={dark ? 'Switch to light' : 'Switch to dark'}>
        <Sprite name={dark ? 'sun' : 'moon'} className="h-5 w-5" />
      </button>
      <button type="button" className={style} onClick={toggleFx} aria-pressed={fx} aria-label="Sounds and celebrations" title={fx ? 'Sounds and celebrations: on' : 'Sounds and celebrations: off'}>
        <Sprite name={fx ? 'soundOn' : 'soundOff'} className="h-5 w-5" />
      </button>
    </>
  );
}
