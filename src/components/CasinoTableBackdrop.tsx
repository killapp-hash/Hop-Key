interface CasinoTableBackdropProps {
  animated?: boolean;
}

export function CasinoTableBackdrop({ animated = true }: CasinoTableBackdropProps) {
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle woven baize felt diamond & suit lattice */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.11]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="casino-felt-lattice" width="56" height="56" patternUnits="userSpaceOnUse">
            <path
              d="M28 2 L54 28 L28 54 L2 28 Z"
              fill="none"
              stroke="#E7C665"
              strokeWidth="0.7"
            />
            <circle cx="28" cy="28" r="1.5" fill="#E7C665" />
            <circle cx="0" cy="0" r="1.2" fill="#E7C665" />
            <circle cx="56" cy="0" r="1.2" fill="#E7C665" />
            <circle cx="0" cy="56" r="1.2" fill="#E7C665" />
            <circle cx="56" cy="56" r="1.2" fill="#E7C665" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#casino-felt-lattice)" />
      </svg>

      {/* Gold Blackjack / Parlor table felt arcs */}
      <svg
        className="absolute inset-0 w-full h-full opacity-35"
        viewBox="0 0 1440 820"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <path id="blackjack-arc" d="M 320 110 Q 720 340 1120 110" />
          <path id="insurance-arc" d="M 390 150 Q 720 355 1050 150" />
        </defs>
        <path
          d="M 180 60 Q 720 430 1260 60"
          fill="none"
          stroke="#D4AF37"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <path
          d="M 270 85 Q 720 390 1170 85"
          fill="none"
          stroke="#F3D574"
          strokeWidth="1.5"
        />
        <text
          fill="#F3D574"
          fontSize="14"
          fontFamily="Playfair Display, Georgia, serif"
          fontWeight="700"
          letterSpacing="5"
        >
          <textPath href="#blackjack-arc" startOffset="50%" textAnchor="middle">
            BLACKJACK PAYS 3 TO 2  •  DEALER STANDS ON ALL 17
          </textPath>
        </text>
        <text
          fill="#D4AF37"
          fontSize="11"
          fontFamily="Playfair Display, Georgia, serif"
          fontWeight="600"
          letterSpacing="4"
        >
          <textPath href="#insurance-arc" startOffset="50%" textAnchor="middle">
            INSURANCE PAYS 2 TO 1
          </textPath>
        </text>

        {/* Bottom felt betting circles */}
        <g stroke="#D4AF37" strokeWidth="1.5" fill="none" opacity="0.8">
          <circle cx="430" cy="745" r="32" />
          <circle cx="430" cy="745" r="24" strokeDasharray="3 3" />
          <circle cx="720" cy="755" r="34" />
          <circle cx="720" cy="755" r="26" strokeDasharray="3 3" />
          <circle cx="1010" cy="745" r="32" />
          <circle cx="1010" cy="745" r="24" strokeDasharray="3 3" />
        </g>
      </svg>

      {/* Top-Left: Vintage Roulette Wheel & Betting Grid */}
      <div className="absolute top-3 left-3 sm:top-6 sm:left-8 flex flex-col items-start gap-2.5 opacity-80 sm:opacity-90">
        <div className="relative w-36 h-36 sm:w-48 sm:h-48 drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            {/* Mahogany outer bowl */}
            <circle cx="100" cy="100" r="95" fill="#3B1A0E" stroke="#C8A14B" strokeWidth="4" />
            <circle cx="100" cy="100" r="85" fill="#5A2814" stroke="#241008" strokeWidth="2" />
            <circle cx="100" cy="100" r="76" fill="#1C0D07" stroke="#D4AF37" strokeWidth="1.5" />

            {/* Spinning inner roulette rotor */}
            <g className={animated ? 'origin-center animate-[spin_28s_linear_infinite]' : ''}>
              {Array.from({ length: 18 }).map((_, i) => {
                const startAngle = (i * 20 - 90) * (Math.PI / 180);
                const endAngle = ((i + 1) * 20 - 90) * (Math.PI / 180);
                const rOuter = 74;
                const rInner = 40;
                const x1 = 100 + rOuter * Math.cos(startAngle);
                const y1 = 100 + rOuter * Math.sin(startAngle);
                const x2 = 100 + rOuter * Math.cos(endAngle);
                const y2 = 100 + rOuter * Math.sin(endAngle);
                const x3 = 100 + rInner * Math.cos(endAngle);
                const y3 = 100 + rInner * Math.sin(endAngle);
                const x4 = 100 + rInner * Math.cos(startAngle);
                const y4 = 100 + rInner * Math.sin(startAngle);
                const fill =
                  i === 0 ? '#0F6B3E' : i % 2 === 1 ? '#991B1B' : '#111827';
                return (
                  <path
                    key={i}
                    d={`M ${x1} ${y1} A ${rOuter} ${rOuter} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 0 0 ${x4} ${y4} Z`}
                    fill={fill}
                    stroke="#D4AF37"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Ivory ball */}
              <circle cx="138" cy="54" r="5" fill="#FAF3E0" stroke="#A18240" strokeWidth="1" />
              <circle cx="136.5" cy="52.5" r="1.6" fill="#FFFFFF" />

              {/* Center cone & brass turret spokes */}
              <circle cx="100" cy="100" r="40" fill="#4A2111" stroke="#D4AF37" strokeWidth="2" />
              <circle cx="100" cy="100" r="24" fill="#2A1208" stroke="#C8A14B" strokeWidth="1.5" />
              <line x1="72" y1="100" x2="128" y2="100" stroke="#E7C665" strokeWidth="4" strokeLinecap="round" />
              <line x1="100" y1="72" x2="100" y2="128" stroke="#E7C665" strokeWidth="4" strokeLinecap="round" />
              <circle cx="72" cy="100" r="4.5" fill="#F3D574" />
              <circle cx="128" cy="100" r="4.5" fill="#F3D574" />
              <circle cx="100" cy="72" r="4.5" fill="#F3D574" />
              <circle cx="100" cy="128" r="4.5" fill="#F3D574" />
              <circle cx="100" cy="100" r="9" fill="#F3D574" stroke="#8C5E14" strokeWidth="2" />
            </g>
          </svg>
        </div>

        {/* Printed Roulette betting table layout */}
        <svg
          viewBox="0 0 180 78"
          className="hidden sm:block w-44 h-20 opacity-70"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="2" y="2" width="176" height="74" rx="4" fill="rgba(7, 38, 26, 0.45)" stroke="#D4AF37" strokeWidth="1.5" />
          <rect x="6" y="6" width="20" height="44" fill="#0F6B3E" stroke="#D4AF37" strokeWidth="1" />
          <text x="16" y="32" textAnchor="middle" fill="#FAF3E0" fontSize="11" fontWeight="700" fontFamily="Playfair Display, serif">
            0
          </text>
          {[
            ['1', '#991B1B'],
            ['2', '#111827'],
            ['3', '#991B1B'],
            ['4', '#111827'],
            ['5', '#991B1B'],
            ['6', '#111827'],
            ['7', '#991B1B'],
            ['8', '#111827'],
            ['9', '#991B1B'],
            ['10', '#111827'],
            ['11', '#111827'],
            ['12', '#991B1B'],
          ].map(([num, bg], idx) => {
            const col = Math.floor(idx / 3);
            const row = 2 - (idx % 3);
            const x = 28 + col * 36;
            const y = 6 + row * 14.5;
            return (
              <g key={num}>
                <rect x={x} y={y} width="35" height="14" fill={bg} stroke="#D4AF37" strokeWidth="0.9" />
                <text
                  x={x + 17.5}
                  y={y + 10.5}
                  textAnchor="middle"
                  fill="#FAF3E0"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  {num}
                </text>
              </g>
            );
          })}
          <rect x="28" y="53" width="35" height="18" fill="none" stroke="#D4AF37" strokeWidth="1" />
          <text x="45.5" y="65" textAnchor="middle" fill="#F3D574" fontSize="7.5" fontWeight="700">
            EVEN
          </text>
          <rect x="64" y="53" width="35" height="18" fill="#991B1B" stroke="#D4AF37" strokeWidth="1" />
          <text x="81.5" y="65" textAnchor="middle" fill="#FAF3E0" fontSize="7.5" fontWeight="700">
            RED
          </text>
          <rect x="100" y="53" width="35" height="18" fill="#111827" stroke="#D4AF37" strokeWidth="1" />
          <text x="117.5" y="65" textAnchor="middle" fill="#FAF3E0" fontSize="7.5" fontWeight="700">
            BLACK
          </text>
          <rect x="136" y="53" width="35" height="18" fill="none" stroke="#D4AF37" strokeWidth="1" />
          <text x="153.5" y="65" textAnchor="middle" fill="#F3D574" fontSize="7.5" fontWeight="700">
            ODD
          </text>
        </svg>
      </div>

      {/* Top-Right: Craps Pass Line & Ivory Dice */}
      <div className="absolute top-4 right-4 sm:top-7 sm:right-8 flex flex-col items-end gap-2 opacity-80 sm:opacity-90">
        <svg viewBox="0 0 210 120" className="w-40 h-24 sm:w-52 sm:h-32 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]">
          {/* Printed Craps corner */}
          <g transform="rotate(6 110 60)" opacity="0.72">
            <rect x="14" y="16" width="184" height="86" rx="10" fill="rgba(7, 38, 26, 0.45)" stroke="#D4AF37" strokeWidth="1.5" />
            <rect x="22" y="24" width="168" height="22" rx="4" fill="none" stroke="#D4AF37" strokeWidth="1" />
            <text x="106" y="39" textAnchor="middle" fill="#F3D574" fontSize="10" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="3">
              PASS LINE
            </text>
            <rect x="22" y="52" width="168" height="40" rx="4" fill="none" stroke="#D4AF37" strokeWidth="1" />
            <text x="106" y="68" textAnchor="middle" fill="#FAF3E0" fontSize="9.5" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="2">
              FIELD
            </text>
            <text x="106" y="83" textAnchor="middle" fill="#E7C665" fontSize="8" fontWeight="600" letterSpacing="1.5">
              2 • 3 • 4 • 9 • 10 • 11 • 12
            </text>
          </g>

          {/* Die 1 (5 pips) */}
          <g transform="translate(36, 46) rotate(-14 22 22)">
            <rect x="0" y="0" width="44" height="44" rx="8" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="2" />
            <circle cx="12" cy="12" r="3.6" fill="#1C1008" />
            <circle cx="32" cy="12" r="3.6" fill="#1C1008" />
            <circle cx="22" cy="22" r="3.8" fill="#991B1B" />
            <circle cx="12" cy="32" r="3.6" fill="#1C1008" />
            <circle cx="32" cy="32" r="3.6" fill="#1C1008" />
          </g>

          {/* Die 2 (6 pips, vintage crimson) */}
          <g transform="translate(96, 54) rotate(12 22 22)">
            <rect x="0" y="0" width="44" height="44" rx="8" fill="#991B1B" stroke="#F3D574" strokeWidth="1.8" />
            <circle cx="12" cy="11" r="3.4" fill="#FAF3E0" />
            <circle cx="12" cy="22" r="3.4" fill="#FAF3E0" />
            <circle cx="12" cy="33" r="3.4" fill="#FAF3E0" />
            <circle cx="32" cy="11" r="3.4" fill="#FAF3E0" />
            <circle cx="32" cy="22" r="3.4" fill="#FAF3E0" />
            <circle cx="32" cy="33" r="3.4" fill="#FAF3E0" />
          </g>
        </svg>
      </div>

      {/* Middle-Right (between Pass Line & Jackpot): Baccarat Felt, Brass Card Shoe & Dealer Chip Rack */}
      <div className="hidden md:flex absolute top-1/2 -translate-y-1/2 right-4 sm:right-8 flex-col items-end gap-2 opacity-85 sm:opacity-95">
        <svg viewBox="0 0 210 175" className="w-44 h-36 sm:w-52 sm:h-44 drop-shadow-[0_12px_22px_rgba(0,0,0,0.52)]">
          {/* Printed Baccarat Player / Banker / Tie felt boxes */}
          <g opacity="0.78">
            <rect x="10" y="6" width="190" height="44" rx="6" fill="rgba(7, 38, 26, 0.45)" stroke="#D4AF37" strokeWidth="1.4" />
            <line x1="74" y1="6" x2="74" y2="50" stroke="#D4AF37" strokeWidth="1" />
            <line x1="136" y1="6" x2="136" y2="50" stroke="#D4AF37" strokeWidth="1" />
            <text x="42" y="26" textAnchor="middle" fill="#FAF3E0" fontSize="8.5" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="1.2">
              PLAYER
            </text>
            <text x="42" y="40" textAnchor="middle" fill="#E7C665" fontSize="7.5" fontWeight="600">
              1 TO 1
            </text>
            <text x="105" y="26" textAnchor="middle" fill="#F3D574" fontSize="8.5" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="1.2">
              TIE
            </text>
            <text x="105" y="40" textAnchor="middle" fill="#E7C665" fontSize="7.5" fontWeight="600">
              8 TO 1
            </text>
            <text x="168" y="26" textAnchor="middle" fill="#FAF3E0" fontSize="8.5" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="1.2">
              BANKER
            </text>
            <text x="168" y="40" textAnchor="middle" fill="#E7C665" fontSize="7.5" fontWeight="600">
              0.95 : 1
            </text>
          </g>

          {/* Mahogany & Brass Dealer Chip Rack */}
          <g transform="translate(8, 62)">
            <rect x="0" y="0" width="112" height="104" rx="8" fill="#3B1A0E" stroke="#C8A14B" strokeWidth="2.5" />
            <rect x="8" y="8" width="96" height="88" rx="4" fill="#1C0D07" stroke="#8C5E14" strokeWidth="1" />
            {[
              { x: 14, color: '#991B1B', trim: '#FAF3E0' },
              { x: 38, color: '#FAF3E0', trim: '#1C1008' },
              { x: 62, color: '#065F46', trim: '#F3D574' },
              { x: 86, color: '#D4AF37', trim: '#3B1A0E' },
            ].map((col) => (
              <g key={col.x}>
                {Array.from({ length: 7 }).map((_, row) => {
                  const cy = 17 + row * 11;
                  return (
                    <g key={row}>
                      <rect
                        x={col.x}
                        y={cy}
                        width="18"
                        height="8"
                        rx="3"
                        fill={col.color}
                        stroke="#C8A14B"
                        strokeWidth="0.9"
                      />
                      <rect x={col.x + 6} y={cy + 1} width="6" height="6" rx="1" fill={col.trim} opacity="0.85" />
                    </g>
                  );
                })}
              </g>
            ))}
          </g>

          {/* Brass Dealing Shoe + Dealt Card */}
          <g transform="translate(128, 66)">
            {/* Dealt Queen of Diamonds peeking below shoe */}
            <g transform="translate(10, 56) rotate(-7 24 22)">
              <rect x="0" y="0" width="46" height="44" rx="4" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.4" />
              <text x="7" y="15" fill="#991B1B" fontSize="11" fontWeight="800" fontFamily="Playfair Display, serif">
                Q
              </text>
              <text x="8" y="26" fill="#991B1B" fontSize="10">♦</text>
              <text x="27" y="34" textAnchor="middle" fill="#991B1B" fontSize="20">♦</text>
            </g>
            {/* Mahogany & Brass Shoe body */}
            <path d="M12 6 L64 6 L72 64 L4 64 Z" fill="#4A2111" stroke="#C8A14B" strokeWidth="2.2" />
            <rect x="16" y="12" width="44" height="12" rx="2" fill="#241008" stroke="#D4AF37" strokeWidth="1" />
            <line x1="10" y1="54" x2="66" y2="54" stroke="#F3D574" strokeWidth="2" />
          </g>
        </svg>
      </div>

      {/* Bottom-Left: Blackjack / Poker Fanned Cards & Clay Poker Chip Stacks */}
      <div className="absolute bottom-4 left-4 sm:bottom-7 sm:left-8 flex items-end gap-3 opacity-85 sm:opacity-95">
        <svg viewBox="0 0 240 165" className="w-48 h-32 sm:w-64 sm:h-44 drop-shadow-[0_14px_22px_rgba(0,0,0,0.55)]">
          {/* Card Back */}
          <g transform="translate(18, 36) rotate(-18 32 48)">
            <rect x="0" y="0" width="66" height="96" rx="6" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.5" />
            <rect x="6" y="6" width="54" height="84" rx="3" fill="#881337" stroke="#D4AF37" strokeWidth="1" />
            <path d="M33 22 L49 48 L33 74 L17 48 Z" fill="none" stroke="#F3D574" strokeWidth="1.2" />
          </g>

          {/* Ace of Spades */}
          <g transform="translate(52, 24) rotate(-6 32 48)">
            <rect x="0" y="0" width="66" height="96" rx="6" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.5" />
            <text x="9" y="20" fill="#1C1008" fontSize="14" fontWeight="800" fontFamily="Playfair Display, serif">
              A
            </text>
            <text x="10" y="33" fill="#1C1008" fontSize="12">♠</text>
            <text x="33" y="60" textAnchor="middle" fill="#1C1008" fontSize="34">♠</text>
          </g>

          {/* King of Hearts */}
          <g transform="translate(92, 22) rotate(9 32 48)">
            <rect x="0" y="0" width="66" height="96" rx="6" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.5" />
            <text x="9" y="20" fill="#991B1B" fontSize="14" fontWeight="800" fontFamily="Playfair Display, serif">
              K
            </text>
            <text x="10" y="33" fill="#991B1B" fontSize="12">♥</text>
            <text x="33" y="60" textAnchor="middle" fill="#991B1B" fontSize="32">♥</text>
          </g>

          {/* Poker Chip Stack 1 (Crimson & Gold) */}
          {[0, 1, 2, 3, 4].map((n) => {
            const cy = 136 - n * 6;
            const fill = n % 2 === 0 ? '#991B1B' : '#FAF3E0';
            const edge = n % 2 === 0 ? '#FAF3E0' : '#991B1B';
            return (
              <g key={`c1-${n}`}>
                <ellipse cx="166" cy={cy + 3} rx="18" ry="8" fill="#1C1008" opacity="0.35" />
                <ellipse cx="166" cy={cy} rx="18" ry="8" fill={fill} stroke="#C8A14B" strokeWidth="1.2" />
                <ellipse cx="166" cy={cy} rx="11" ry="4.5" fill="none" stroke={edge} strokeWidth="1.3" strokeDasharray="4 3" />
              </g>
            );
          })}

          {/* Poker Chip Stack 2 (Emerald & Gold) */}
          {[0, 1, 2].map((n) => {
            const cy = 144 - n * 6;
            const fill = n === 2 ? '#D4AF37' : '#065F46';
            return (
              <g key={`c2-${n}`}>
                <ellipse cx="204" cy={cy + 3} rx="18" ry="8" fill="#1C1008" opacity="0.35" />
                <ellipse cx="204" cy={cy} rx="18" ry="8" fill={fill} stroke="#FAF3E0" strokeWidth="1.2" />
                <ellipse cx="204" cy={cy} rx="11" ry="4.5" fill="none" stroke="#F3D574" strokeWidth="1.2" strokeDasharray="4 3" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom-Right: Vintage 7-7-7 Slot Machine */}
      <div className="absolute bottom-4 right-4 sm:bottom-7 sm:right-8 opacity-80 sm:opacity-90">
        <svg viewBox="0 0 185 180" className="w-36 h-36 sm:w-48 sm:h-48 drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]">
          {/* Lever arm & crimson knob */}
          <path d="M144 96 L160 96 L160 44" fill="none" stroke="#D4AF37" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="36" r="10" fill="#B91C1C" stroke="#F3D574" strokeWidth="2" />
          <circle cx="157" cy="33" r="3" fill="#FCA5A5" />

          {/* Mahogany & Brass Slot Cabinet */}
          <path
            d="M24 44 Q86 14 148 44 L148 158 L24 158 Z"
            fill="#3B1A0E"
            stroke="#C8A14B"
            strokeWidth="3.5"
          />
          <rect x="34" y="48" width="104" height="16" rx="3" fill="#991B1B" stroke="#F3D574" strokeWidth="1.2" />
          <text
            x="86"
            y="60"
            textAnchor="middle"
            fill="#F3D574"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="Playfair Display, serif"
            letterSpacing="2"
          >
            JACKPOT
          </text>

          {/* 3 Reel Windows */}
          <rect x="34" y="72" width="104" height="46" rx="4" fill="#1C1008" stroke="#D4AF37" strokeWidth="2" />
          {[0, 1, 2].map((r) => {
            const rx = 39 + r * 33;
            return (
              <g key={r}>
                <rect x={rx} y="77" width="28" height="36" rx="2" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1" />
                <text
                  x={rx + 14}
                  y="104"
                  textAnchor="middle"
                  fill={r === 1 ? '#991B1B' : '#B45309'}
                  fontSize="24"
                  fontWeight="800"
                  fontFamily="Playfair Display, serif"
                >
                  7
                </text>
              </g>
            );
          })}

          {/* Coin tray */}
          <rect x="40" y="128" width="92" height="20" rx="3" fill="#1A0E08" stroke="#C8A14B" strokeWidth="1.5" />
          <circle cx="62" cy="139" r="5" fill="#F3D574" stroke="#926213" strokeWidth="1" />
          <circle cx="74" cy="140" r="5" fill="#E7C665" stroke="#926213" strokeWidth="1" />
          <circle cx="86" cy="139" r="5" fill="#F3D574" stroke="#926213" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}
