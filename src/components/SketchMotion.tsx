import { BicycleMotion } from './BicycleMotion';
import type { SketchSceneName } from './SketchIllustration';
import './SketchMotion.css';

// Coordinates are in the original drawings. The bike has horizontal padding
// in the 4:3 export. A mask removes only the portions drawn in motion.
const drawings = {
  'hero-studio': {
    width: 1254, height: 1254, eyes: [397, 349, 435, 330, -26],
    cut: `M731 80H1190V356H731Z
      M640 361H830V509H677L661 527Q647 498 640 466Z
      M765 865H838L844 912Q844 939 875 961L869 1034H765Z
      M1064 1040H1165V1166H1000V1142Q1048 1140 1048 1101L1064 1101Z`,
  },
  'work-studio': {
    width: 1448, height: 1086, eyes: [688, 258, 732, 278, 25],
    cut: 'M577 444H699V553L652 599H574Z',
  },
  'notes-studio': {
    width: 1448, height: 1086, eyes: [300, 510, 353, 500, -11],
    cut: 'M130 652H213V720L251 722V846H141V803H130Z M970 160H1395V477H1248Q1200 452 1153 449L1132 431L1103 424Q1055 407 1013 403H970Z',
  },
  'about-studio': {
    width: 1672, height: 1254, eyes: [544, 204, 578, 191, -22], cut: '',
  },
  'contact-studio': {
    width: 1448, height: 1086, eyes: [629, 133, 666, 145, 18],
    cut: 'M864 200H1060V368H864Z M383 166H540V295L504 295Q482 318 439 314H383Z',
  },
} as const;

function Blink({ scene }: { scene: SketchSceneName }) {
  const [x1, y1, x2, y2, angle] = drawings[scene].eyes;
  return (
    <g className="ink-blink">
      {[[x1, y1], [x2, y2]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <ellipse rx="9.6" ry="12.3" stroke="none" fill="var(--art-paper)" />
          <path d="M-8 0Q0 6 8 0" strokeWidth="5.5" />
        </g>
      ))}
    </g>
  );
}

function TossAndReach({ launches }: { launches: number }) {
  return (
    <>
      <path d="M637 477Q646 453 674 500L684 534 665 542Z" fill="var(--art-paper)" stroke="none" />
      <path d="M677 506Q689 532 688 549" strokeWidth="8" />
      <g className="paper-lift">
        <g key={launches} className={launches ? 'paper-toss' : undefined}>
          <OutlinedPath
            d="M636 483Q668 452 682 428C696 405 716 391 734 374C748 362 758 376 742 392L733 403Q729 411 750 404C779 396 808 388 808 405Q824 411 806 423Q807 432 782 441L748 455C725 466 713 457 695 478L657 530"
            width={8}
          />
          <path d="M808 405Q792 402 759 418M806 423Q792 419 761 432" strokeWidth="5.5" />
          <path d="M706 440Q714 426 736 431Q717 433 706 440Z" fill="var(--art-ink)" stroke="none" />
        </g>
      </g>
      <path d="M604 513 643 470Q653 521 686 552L642 580Z" fill="var(--art-paper)" stroke="none" />
      <path d="M609 504 642 471Q653 519 686 551" strokeWidth="8" />

      {/* The far side of the face is revealed as the paw swings away. */}
      <path d="M848 915Q846 934 867 956L882 972 883 1018 869 1027 840 984 836 955 847 944Z" stroke="none" fill="var(--art-paper)" />
      <path d="M843 906Q837 928 852 949M862 1027 863 1040" strokeWidth="4" stroke="var(--art-edge)" />
      <path d="M848 909Q845 936 869 960" strokeWidth="6.5" />
      <g className="kitten-reach">
        <OutlinedPath
          d="M869 1029C825 984 823 958 808 932C798 916 782 912 791 896C799 878 817 882 828 901C841 925 851 944 870 959"
          width={7}
        />
        <path d="M796 904 801 908M799 895 806 902M808 890 813 898" strokeWidth="4.5" />
      </g>
      <path d="M867 1033 867 995Q877 971 900 961V1034Z" fill="var(--art-paper)" stroke="none" />
      <path d="M852 936Q859 950 869 959" strokeWidth="6.5" />
      <path d="M869 998Q866 1014 870 1044" strokeWidth="6" />
    </>
  );
}

function PlaneScene({ launches }: { launches: number }) {
  const tail = 'M1037 1127 C1084 1132 1104 1103 1104 1081';
  return (
    <>
      <TossAndReach launches={launches} />
      <g className="paper-trail" stroke="var(--art-line)" strokeWidth="7.5">
        <path d="M754 349 Q816 280 922 247" strokeDasharray="19 30" />
      </g>
      <path
        className="paper-star"
        d="M1134 117 1142 129 1158 125 1148 139 1155 153 1138 149 1125 161 1126 145 1114 137 1130 132Z"
        stroke="var(--art-line)" strokeWidth="6"
      />
      <g className="kitten-tail">
        <path d={tail} stroke="var(--art-edge)" strokeWidth="45" />
        <path d={tail} strokeWidth="36" />
        <path d={tail} stroke="var(--art-paper)" strokeWidth="22" />
        <path d={tail} stroke="var(--art-spot)" strokeWidth="22" pathLength="100" strokeDasharray="0 46 60" strokeDashoffset="10" />
      </g>
      <path d="M1046 1101Q1041 1139 1002 1141L992 1130 1025 1105Z" stroke="none" fill="var(--art-paper)" />
      <path d="M1049 1092Q1046 1143 1002 1142H993" strokeWidth="7" />
    </>
  );
}

function OutlinedPath({ d, width = 7, fill = 'var(--art-paper)' }: { d: string; width?: number; fill?: string }) {
  return (
    <>
      <path d={d} fill="none" stroke="var(--art-edge)" strokeWidth={width + 7} />
      <path d={d} fill={fill} strokeWidth={width} />
    </>
  );
}

function TabletScene() {
  return (
    <>
      {/* Continue the shirt and the tablet rim behind the moving wrist. */}
      <path d="M569 442H668L686 534 687 577 649 611H569Z" fill="var(--art-paper)" stroke="none" />
      <path d="M647 409Q633 455 598 548" strokeWidth="4.5" />
      <OutlinedPath d="M669 439Q677 472 683 534" fill="none" />
      <path d="M597 568 590 609" strokeWidth="7" />
      <OutlinedPath d="M646 615 709 549Q716 540 731 540H763" fill="none" width={8} />
      <path d="M658 620 718 560Q724 555 735 555H761" strokeWidth="5" />
      <path className="tablet-mark" d="M703 596Q711 586 721 587T738 581" strokeWidth="5" pathLength="1" />
      <g className="tablet-hand" fill="var(--art-paper)" strokeWidth="7">
        <OutlinedPath d="M619 474Q612 463 621 460Q628 456 635 467L710 583 709 596 695 588Z" />
        <OutlinedPath d="M545 542C604 543 613 498 643 499Q685 501 692 526Q696 536 686 544Q685 556 674 557Q672 568 652 562C643 559 641 586 606 587L531 605" />
        <path d="M685 545Q687 527 651 520M674 557Q676 545 649 540" strokeWidth="6" />
      </g>
      <path d="M510 536Q548 535 566 524Q577 523 581 533Q562 560 566 617L500 629Z" fill="var(--art-paper)" stroke="none" />
      <path d="M506 621Q533 537 554 533Q569 525 581 533Q562 560 566 617" strokeWidth="7" />
      <g className="cat-purr" stroke="var(--art-line)" strokeWidth="5">
        <path d="M795 459q-17 -10 -20 -28" pathLength="1" />
        <path d="M776 469q-21 -8 -27 -27" pathLength="1" />
      </g>
    </>
  );
}

// Both feet pivot where the socks disappear into the trousers. Keep the
// hems in front, so even the farthest kick has a continuous silhouette.
function Sneakers() {
  return (
    <>
      <g className="notes-foot-back" fill="var(--art-paper)" strokeWidth="8">
        <OutlinedPath d="M1034 420 1055 311 1113 324 1091 441Z" width={8} />
        <OutlinedPath d="M1050 346Q1040 346 1033 329L1019 294Q1012 273 1038 257C1081 230 1140 196 1173 196Q1214 194 1210 230Q1206 256 1169 273L1136 319Q1135 341 1119 342L1103 323Q1078 313 1055 329Z" width={8} />
        <path d="M1022 295C1039 275 1184 198 1209 216M1122 237Q1141 264 1169 273M1103 323 1141 261M1115 308 1136 318M1125 292 1146 302M1136 276 1156 287" strokeWidth="6" />
      </g>
      <g className="notes-foot-front" fill="var(--art-paper)" strokeWidth="8">
        <OutlinedPath d="M1161 468 1199 369 1251 382 1222 488Z" width={8} />
        <OutlinedPath d="M1190 395Q1181 393 1175 377L1166 342C1161 321 1173 317 1209 303Q1307 259 1338 276C1379 290 1351 341 1313 350L1273 391Q1264 416 1252 408L1243 387Q1222 374 1198 379Z" width={8} />
        <path d="M1169 346C1199 325 1336 273 1356 304M1276 308Q1289 338 1313 350M1243 387 1291 336M1257 376 1273 390M1268 360 1286 377M1280 349 1298 365" strokeWidth="6" />
      </g>
      <path d="M1002 417Q1007 403 1016 405Q1083 410 1123 436M1146 460Q1150 445 1167 449Q1212 454 1248 482" stroke="var(--art-edge)" strokeWidth="13" />
      <path d="M1002 417Q1007 403 1016 405Q1083 410 1123 436L1107 462 1022 464 1006 426Z M1146 460Q1150 445 1167 449Q1212 454 1248 482L1253 488 1234 502 1154 494Z" fill="var(--art-ink)" strokeWidth="7" />
    </>
  );
}

function NotebookScene() {
  return (
    <>
      <Sneakers />
      <path d="M190 758Q245 695 281 718L279 808H190Z" stroke="none" fill="var(--art-paper)" />
      <OutlinedPath d="M187 755Q225 718 255 712" fill="none" />
      <path d="M139 834 169 811Q185 803 255 808H273V859H139Z" stroke="none" fill="var(--art-paper)" />
      <path d="M126 838 169 807Q223 805 299 808" strokeWidth="7" />
      <path className="notebook-mark" d="M210 841q10 -10 10 -5t9 0q6 -6 7 0t13 -2" pathLength="1" strokeWidth="4.5" />
      <g className="notebook-hand" fill="var(--art-paper)" strokeWidth="7.5">
        <OutlinedPath d="M245 772Q251 745 212 741C157 728 137 801 163 820Q185 836 214 812Q237 806 245 772Z" />
        <g className="notebook-pen" fill="var(--art-ink)" strokeWidth="4">
          <OutlinedPath d="M166 691C162 673 179 667 186 682L231 817 233 840 216 820Z" width={4} fill="var(--art-ink)" />
        </g>
        <path d="M164 759Q173 745 185 746L214 785Q222 794 219 801Q214 809 203 800Q196 805 186 799L161 773Z" stroke="none" />
        <path d="M154 771Q164 742 186 741" fill="none" strokeWidth="6.5" />
        <path d="M177 777Q210 813 218 803Q224 795 212 780L201 766M171 801Q191 823 212 813Q219 811 217 804" strokeWidth="6" />
      </g>
      <path d="M303 803Q319 738 368 751" strokeWidth="7" />
    </>
  );
}

function HelloScene() {
  return (
    <>
      <g className="hello-hand">
        <OutlinedPath
          d="M468 325 462 305 419 262C411 254 418 242 428 250L444 263 421 240C413 231 424 222 433 231L454 253 431 224C424 213 436 206 445 217L466 245 452 218C445 205 458 199 465 211L492 252 501 236C508 226 522 230 516 245Q506 276 497 291L500 312Q483 328 468 325Z"
        />
        <path d="M492 252Q485 258 483 264" strokeWidth="5" />
      </g>
      <path d="M462 326Q484 329 501 310L506 315Q502 330 463 336Z" fill="var(--art-paper)" stroke="none" />
      <path d="M464 326Q485 328 501 310" strokeWidth="6" />
      <path d="M623 335H695V429H623Z" fill="var(--art-paper)" stroke="none" />
      <g className="mug-steam" strokeWidth="6.5">
        <path d="M645 426C618 398 668 390 642 363Q625 344 647 325" pathLength="1" />
        <path d="M669 420C641 389 692 385 666 353Q653 335 671 321" pathLength="1" />
      </g>
    </>
  );
}

export function SketchMotion({ scene, maskId, launches }: { scene: SketchSceneName; maskId: string; launches: number }) {
  const { width, height, cut } = drawings[scene];
  const offset = scene === 'about-studio' ? -209 : 0;
  return (
    <>
      {scene === 'about-studio' && <BicycleMotion maskId={maskId} />}
      <span className="ambient ambient-ink" aria-hidden="true">
        <svg
          viewBox={`${offset} 0 ${width} ${height}`}
          fill="none"
          stroke="var(--art-ink)"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {cut && (
            <defs>
              <clipPath id={maskId} clipPathUnits="objectBoundingBox">
                <path
                  transform={`scale(${1 / width} ${1 / height})`}
                  clipRule="evenodd"
                  d={`M0 0H${width}V${height}H0Z ${cut}`}
                />
              </clipPath>
            </defs>
          )}
          <Blink scene={scene} />
          {scene === 'hero-studio' && <PlaneScene launches={launches} />}
          {scene === 'work-studio' && <TabletScene />}
          {scene === 'notes-studio' && <NotebookScene />}
          {scene === 'contact-studio' && <HelloScene />}
        </svg>
      </span>
    </>
  );
}
