export function SiteBackground() {
  return (
    <div className="site-backdrop" aria-hidden>
      <svg
        className="site-backdrop-art"
        viewBox="0 0 1000 560"
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <linearGradient id="site-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-paper)" />
            <stop offset="1" stopColor="var(--color-marigold-soft)" />
          </linearGradient>
          <radialGradient id="site-sun">
            <stop offset="0" stopColor="var(--color-marigold-bright)" stopOpacity=".55" />
            <stop offset="1" stopColor="var(--color-marigold-bright)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="site-mist">
            <stop offset="0" stopColor="var(--color-paper)" stopOpacity="0" />
            <stop offset=".5" stopColor="var(--color-paper)" stopOpacity=".8" />
            <stop offset="1" stopColor="var(--color-paper)" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="1000" height="560" fill="url(#site-sky)" />

        <g className="site-sun">
          <circle cx="760" cy="210" r="190" fill="url(#site-sun)" />
          <circle cx="760" cy="210" r="62" fill="var(--color-marigold-bright)" />
        </g>

        <g
          className="site-birds"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M0 120q9-9 18 0q9-9 18 0" />
          <path d="M45 145q7-7 14 0q7-7 14 0" />
          <path d="M-30 155q6-6 12 0q6-6 12 0" />
        </g>

        <path
          fill="var(--color-sage-deep)"
          d="M0 370C110 330 190 250 300 290S470 380 590 310S760 240 860 300S960 330 1000 310V560H0Z"
        />
        <ellipse className="site-mist site-mist-a" cx="350" cy="375" rx="420" ry="28" fill="url(#site-mist)" />

        <path
          fill="var(--color-leaf)" fillOpacity="0.55"
          d="M0 430C130 360 240 370 340 420S540 450 660 390S880 350 1000 410V560H0Z"
        />
        <ellipse className="site-mist site-mist-b" cx="650" cy="450" rx="450" ry="26" fill="url(#site-mist)" />

        <path
          fill="var(--color-primary)" fillOpacity="0.8"
          d="M0 480C160 440 250 505 420 485S690 430 820 465S950 480 1000 465V560H0Z"
        />
        <path
          fill="var(--color-primary-deep)"
          d="M0 525C150 495 300 545 500 525S820 500 1000 530V560H0Z"
        />
      </svg>
    </div>
  );
}
