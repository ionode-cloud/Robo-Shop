import { useEffect, useRef } from 'react';
import lottie from 'lottie-web/build/player/lottie_light';
import roboLoaderData from '../../assets/robo-loader.json';

const SIZE_CLASSES = {
  xs: 'w-12 h-10',
  sm: 'w-20 h-16',
  md: 'w-28 h-24',
  lg: 'w-36 h-28',
  xl: 'w-44 h-36',
};

export default function RoboLoader({
  size = 'md',
  label = 'Loading...',
  className = '',
  fullScreen = false,
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const anim = lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: roboLoaderData,
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
      },
    });

    return () => {
      anim.destroy();
    };
  }, []);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const wrapperClass = fullScreen
    ? `min-h-screen flex flex-col items-center justify-center gap-2 ${className}`
    : `flex flex-col items-center justify-center gap-2 ${className}`;

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div
        ref={containerRef}
        className={`${sizeClass} pointer-events-none select-none`}
        aria-hidden="true"
      />
      {label && (
        <p className="text-xs sm:text-sm font-medium text-gray-500 tracking-wide">
          {label}
        </p>
      )}
    </div>
  );
}
