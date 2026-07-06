import { useState, useEffect } from 'react';

export default function CountdownTimer({ startDate, endDate }) {
  const calculateTimeLeft = () => {
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 24 * 60 * 60 * 1000); // default to yesterday
    const end = endDate ? new Date(endDate) : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // default to 3 days from now
    
    let target = end;
    let statusText = 'Ends In';
    
    if (now < start) {
      // Sale has not started yet, count down to start
      target = start;
      statusText = 'Starts In';
    } else if (now > end) {
      // Sale has ended
      return { days: 0, hours: 0, minutes: 0, seconds: 0, statusText: 'Ended' };
    }
    
    const difference = target - now;
    if (difference <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, statusText: 'Ended' };
    
    return {
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
      seconds: Math.floor((difference / 1000) % 60),
      statusText
    };
  };

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

  useEffect(() => {
    // Initial run
    setTimeLeft(calculateTimeLeft());
    
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [startDate, endDate]);

  const units = [
    { label: 'Days', value: timeLeft.days },
    { label: 'Hours', value: timeLeft.hours },
    { label: 'Mins', value: timeLeft.minutes },
    { label: 'Secs', value: timeLeft.seconds },
  ];

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Dynamic Status Label */}
      <span className="text-accent text-[11px] font-black uppercase tracking-widest bg-accent/15 border border-accent/25 px-3 py-1 rounded-lg mb-1 shadow-sm">
        ⏳ Sale {timeLeft.statusText}
      </span>
      
      <div className="flex items-center gap-1.5 sm:gap-3">
        {units.map(({ label, value }, index) => (
          <div key={label} className="flex items-center gap-1.5 sm:gap-3">
            <div className="text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center border border-white/30">
                <span className="font-display font-black text-xl sm:text-2xl text-white leading-none">
                  {String(value).padStart(2, '0')}
                </span>
              </div>
              <div className="text-white/70 text-[10px] sm:text-xs mt-1 font-medium uppercase tracking-wide">
                {label}
              </div>
            </div>
            {index < units.length - 1 && (
              <span className="font-bold text-white text-lg sm:text-2xl mb-4 sm:mb-5 opacity-70">:</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
