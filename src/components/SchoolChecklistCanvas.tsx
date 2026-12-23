import React from 'react';
import type {
  ChecklistItem,
  HostTier,
  LayoutMode,
  PaperConfig,
  RowCountOption,
  ThemeId,
  ThemeOption,
} from '../types/print';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Crisp black & white checklist for everyday low-ink printing',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#111111]', 'bg-[#94A3B8]'],
  },
  {
    id: 'sunny-pencil',
    name: 'Sunny Pencil',
    description: 'Warm pastel yellow sheet with classic pencil banner',
    isPro: true,
    swatchClasses: ['bg-[#FCE992]', 'bg-[#1959A8]', 'bg-[#E8A4B4]'],
  },
  {
    id: 'notebook-grid',
    name: 'Notebook Grid',
    description: 'Ruled classroom paper with sky-blue & coral accents',
    isPro: true,
    swatchClasses: ['bg-[#FDFEFF]', 'bg-[#2B6CB0]', 'bg-[#E07A7A]'],
  },
  {
    id: 'classroom-chalkboard',
    name: 'Classroom Chalkboard',
    description: 'Deep matte slate-green chalkboard with chalk-yellow header',
    isPro: true,
    swatchClasses: ['bg-[#233D35]', 'bg-[#F6DC78]', 'bg-[#F4F7F5]'],
  },
];

interface ThemeVectorPalette {
  pageFill: string;
  titleFill: string;
  titleHaloStroke: string | null;
  headingFill: string;
  itemTextFill: string;
  ruleStroke: string;
  infoRuleStroke: string;
  checkboxFill: string;
  checkboxStroke: string | null;
  checkboxStrokeWidth: number;
  cutLineStroke: string;
  marginAccentStroke: string | null;
  headerDividerStroke: string | null;
  pencilMode: 'monochrome' | 'color' | 'notebook' | 'chalk';
  titleFont: string;
  bodyFont: string;
}

const THEME_PALETTES: Record<ThemeId, ThemeVectorPalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    titleFill: '#111111',
    titleHaloStroke: null,
    headingFill: '#111111',
    itemTextFill: '#1F2937',
    ruleStroke: '#737373',
    infoRuleStroke: '#525252',
    checkboxFill: '#FFFFFF',
    checkboxStroke: '#262626',
    checkboxStrokeWidth: 0.9,
    cutLineStroke: '#737373',
    marginAccentStroke: null,
    headerDividerStroke: null,
    pencilMode: 'monochrome',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'sunny-pencil': {
    pageFill: '#FCE992',
    titleFill: '#1959A8',
    titleHaloStroke: '#FFFFFF',
    headingFill: '#241E12',
    itemTextFill: '#2E2514',
    ruleStroke: '#A6883B',
    infoRuleStroke: '#967A34',
    checkboxFill: '#FFFFFF',
    checkboxStroke: null,
    checkboxStrokeWidth: 0,
    cutLineStroke: '#8F7330',
    marginAccentStroke: null,
    headerDividerStroke: null,
    pencilMode: 'color',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'notebook-grid': {
    pageFill: '#FDFEFF',
    titleFill: '#1E3A5F',
    titleHaloStroke: null,
    headingFill: '#1E3A5F',
    itemTextFill: '#1E293B',
    ruleStroke: '#9AC0E5',
    infoRuleStroke: '#6B9AD0',
    checkboxFill: '#FFFFFF',
    checkboxStroke: '#2B6CB0',
    checkboxStrokeWidth: 0.95,
    cutLineStroke: '#94A3B8',
    marginAccentStroke: '#E07A7A',
    headerDividerStroke: '#D8E7F6',
    pencilMode: 'notebook',
    titleFont: '"Helvetica", Arial, sans-serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
  'classroom-chalkboard': {
    pageFill: '#233D35',
    titleFill: '#F6DC78',
    titleHaloStroke: null,
    headingFill: '#F4F7F5',
    itemTextFill: '#EBF2EE',
    ruleStroke: '#82A096',
    infoRuleStroke: '#9CB8AF',
    checkboxFill: 'none',
    checkboxStroke: '#EDF3EF',
    checkboxStrokeWidth: 1.05,
    cutLineStroke: '#8CA99F',
    marginAccentStroke: null,
    headerDividerStroke: null,
    pencilMode: 'chalk',
    titleFont: '"Times", Georgia, serif',
    bodyFont: '"Helvetica", Arial, sans-serif',
  },
};

function clampText(text: string, maxChars: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function getTitleFontSize(text: string, isTwoUp: boolean): number {
  const len = text.length;
  if (isTwoUp) {
    if (len <= 14) return 21;
    if (len <= 20) return 18;
    if (len <= 28) return 15;
    return 12.5;
  }
  if (len <= 18) return 28;
  if (len <= 26) return 24;
  return 20;
}

interface PencilProps {
  x: number;
  y: number;
  width: number;
  height: number;
  mode: ThemeVectorPalette['pencilMode'];
}

function renderVectorPencil({ x, y, width, height, mode }: PencilProps) {
  const eraserW = height * 1.15;
  const ferruleW = height * 0.72;
  const coneW = height * 1.48;
  const barrelW = Math.max(24, width - eraserW - ferruleW - coneW);

  const ferruleX = x + eraserW;
  const barrelX = ferruleX + ferruleW;
  const coneX = barrelX + barrelW;
  const tipX = coneX + coneW;
  const midY = y + height / 2;

  const tipRatio = 0.34;
  const leadStartX = tipX - coneW * tipRatio;
  const leadHalfH = (height / 2) * tipRatio;

  if (mode === 'monochrome') {
    const stroke = '#222222';
    return (
      <g>
        {/* Eraser */}
        <rect
          x={x}
          y={y}
          width={eraserW + 2}
          height={height}
          rx={height * 0.3}
          ry={height * 0.3}
          fill="#F3F4F6"
          stroke={stroke}
          strokeWidth={0.85}
        />
        {/* Ferrule */}
        <rect
          x={ferruleX}
          y={y}
          width={ferruleW}
          height={height}
          fill="#E5E7EB"
          stroke={stroke}
          strokeWidth={0.85}
        />
        <line
          x1={ferruleX + ferruleW * 0.36}
          y1={y + 1.2}
          x2={ferruleX + ferruleW * 0.36}
          y2={y + height - 1.2}
          stroke={stroke}
          strokeWidth={0.55}
        />
        <line
          x1={ferruleX + ferruleW * 0.66}
          y1={y + 1.2}
          x2={ferruleX + ferruleW * 0.66}
          y2={y + height - 1.2}
          stroke={stroke}
          strokeWidth={0.55}
        />
        {/* Barrel */}
        <rect
          x={barrelX}
          y={y}
          width={barrelW}
          height={height}
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth={0.85}
        />
        <line
          x1={barrelX}
          y1={y + height * 0.32}
          x2={coneX}
          y2={y + height * 0.32}
          stroke="#9CA3AF"
          strokeWidth={0.55}
        />
        <line
          x1={barrelX}
          y1={y + height * 0.68}
          x2={coneX}
          y2={y + height * 0.68}
          stroke="#9CA3AF"
          strokeWidth={0.55}
        />
        {/* Sharpened Cone */}
        <polygon
          points={`${coneX},${y} ${tipX},${midY} ${coneX},${y + height}`}
          fill="#FFFFFF"
          stroke={stroke}
          strokeWidth={0.85}
          strokeLinejoin="round"
        />
        {/* Graphite Tip */}
        <polygon
          points={`${leadStartX},${midY - leadHalfH} ${tipX},${midY} ${leadStartX},${midY + leadHalfH}`}
          fill="#222222"
        />
      </g>
    );
  }

  const colors =
    mode === 'notebook'
      ? {
          eraser: '#E99B9B',
          ferrule: '#CBD5E1',
          crimp: '#94A3B8',
          barrelMain: '#3B7DC4',
          barrelTop: '#5B9BE0',
          barrelBottom: '#255B98',
          wood: '#ECD0A8',
          lead: '#1E3A5F',
        }
      : mode === 'chalk'
        ? {
            eraser: '#D99BA7',
            ferrule: '#A9BDB6',
            crimp: '#7D958D',
            barrelMain: '#E8CC68',
            barrelTop: '#F6DF89',
            barrelBottom: '#C7A94A',
            wood: '#E4CDA7',
            lead: '#F4F7F5',
          }
        : {
            eraser: '#E59BB0',
            ferrule: '#C5CBD3',
            crimp: '#8E98A4',
            barrelMain: '#F2BE22',
            barrelTop: '#FAD44E',
            barrelBottom: '#D69D12',
            wood: '#EBD0A4',
            lead: '#24201B',
          };

  return (
    <g>
      {/* Eraser */}
      <rect
        x={x}
        y={y}
        width={eraserW + 2}
        height={height}
        rx={height * 0.3}
        ry={height * 0.3}
        fill={colors.eraser}
      />
      {/* Ferrule */}
      <rect x={ferruleX} y={y} width={ferruleW} height={height} fill={colors.ferrule} />
      <line
        x1={ferruleX + ferruleW * 0.34}
        y1={y + 1.2}
        x2={ferruleX + ferruleW * 0.34}
        y2={y + height - 1.2}
        stroke={colors.crimp}
        strokeWidth={0.65}
      />
      <line
        x1={ferruleX + ferruleW * 0.68}
        y1={y + 1.2}
        x2={ferruleX + ferruleW * 0.68}
        y2={y + height - 1.2}
        stroke={colors.crimp}
        strokeWidth={0.65}
      />
      {/* Hexagonal Barrel (3 flat facets) */}
      <rect x={barrelX} y={y} width={barrelW} height={height} fill={colors.barrelMain} />
      <rect x={barrelX} y={y} width={barrelW} height={height * 0.28} fill={colors.barrelTop} />
      <rect
        x={barrelX}
        y={y + height * 0.72}
        width={barrelW}
        height={height * 0.28}
        fill={colors.barrelBottom}
      />
      {/* Wood Cone */}
      <polygon
        points={`${coneX},${y} ${tipX},${midY} ${coneX},${y + height}`}
        fill={colors.wood}
      />
      {/* Graphite Point */}
      <polygon
        points={`${leadStartX},${midY - leadHalfH} ${tipX},${midY} ${leadStartX},${midY + leadHalfH}`}
        fill={colors.lead}
      />
    </g>
  );
}

export interface SchoolChecklistCanvasProps {
  bannerTitle: string;
  studentName: string;
  studentClass: string;
  taskColumnLabel: string;
  layoutMode: LayoutMode;
  rowCount: RowCountOption;
  showQtyColumn: boolean;
  showCutGuides: boolean;
  items: ChecklistItem[];
  paper: PaperConfig;
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
}

export function SchoolChecklistCanvas({
  bannerTitle,
  studentName,
  studentClass,
  taskColumnLabel,
  layoutMode,
  rowCount,
  showQtyColumn,
  showCutGuides,
  items,
  paper,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
}: SchoolChecklistCanvasProps) {
  const palette = THEME_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const centerX = widthPt / 2;
  const isTwoUp = layoutMode === 'two-up';

  const displayTitle = clampText(bannerTitle || 'Back to School!', 36);
  const displayTaskHeader = clampText(taskColumnLabel || 'To-Do & Supplies', 28);
  const titleFontSize = getTitleFontSize(displayTitle, isTwoUp);

  const safeTop = marginPt;
  const listBottom = heightPt - 50;
  const watermarkY = heightPt - 32;

  const slips: Array<{ x: number; width: number; key: string }> = isTwoUp
    ? [
        { x: marginPt, width: centerX - marginPt - 20, key: 'left-slip' },
        { x: centerX + 20, width: widthPt - marginPt - (centerX + 20), key: 'right-slip' },
      ]
    : [{ x: marginPt + 12, width: widthPt - (marginPt + 12) * 2, key: 'full-slip' }];

  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  const renderSlip = (slipX: number, slipW: number, slipKey: string) => {
    const slipCenterX = slipX + slipW / 2;
    const slipRight = slipX + slipW;

    const isSunnyOverlap = themeId === 'sunny-pencil';
    const pencilH = isTwoUp ? (isSunnyOverlap ? 12 : 9.5) : isSunnyOverlap ? 14.5 : 11.5;
    const pencilY = isSunnyOverlap
      ? safeTop + (isTwoUp ? 22 : 28)
      : safeTop + (isTwoUp ? 28 : 34);
    const titleY = isSunnyOverlap
      ? pencilY + (isTwoUp ? 5 : 6)
      : safeTop + (isTwoUp ? 20 : 25);

    const infoY = safeTop + (isTwoUp ? 60 : 72);
    const colHeaderY = infoY + (isTwoUp ? 24 : 28);
    const rowsTop = colHeaderY + (isTwoUp ? 9 : 11);
    const availableH = listBottom - rowsTop;
    const rowPitch = availableH / rowCount;

    const boxSize = Math.min(isTwoUp ? 11.2 : 13.5, rowPitch * 0.56);
    const colGap = isTwoUp ? 8 : 12;
    const qtyW = isTwoUp ? 22 : 36;
    const qtyX = slipX + boxSize + colGap;
    const itemX = showQtyColumn ? qtyX + qtyW + colGap : slipX + boxSize + colGap;
    const itemW = slipRight - itemX;

    // Student info row math
    const infoFontSize = isTwoUp ? 9.5 : 11;
    const nameLabelW = isTwoUp ? 30 : 36;
    const classLabelW = isTwoUp ? 30 : 35;
    const infoMidGap = isTwoUp ? 12 : 20;
    const nameBlockW = (slipW - infoMidGap) * 0.54;
    const nameLineStart = slipX + nameLabelW;
    const nameLineEnd = slipX + nameBlockW;
    const classX = nameLineEnd + infoMidGap;
    const classLineStart = classX + classLabelW;
    const classLineEnd = slipRight;

    const maxNameChars = Math.max(8, Math.floor((nameLineEnd - nameLineStart) / (isTwoUp ? 5.2 : 5.8)));
    const maxClassChars = Math.max(6, Math.floor((classLineEnd - classLineStart) / (isTwoUp ? 5.2 : 5.8)));
    const maxItemChars = Math.max(18, Math.floor(itemW / (isTwoUp ? 4.9 : 5.6)));
    const maxQtyChars = isTwoUp ? 4 : 6;

    const rowFontSize = Math.min(isTwoUp ? 9.2 : 10.8, rowPitch * 0.44);
    const checkCx = slipX + boxSize / 2;
    const checkCy = colHeaderY - 3.5;

    return (
      <g key={slipKey}>
        {/* Subtle vertical coral margin accent for Notebook Grid theme */}
        {palette.marginAccentStroke ? (
          <line
            x1={slipX - (isTwoUp ? 7 : 10)}
            y1={safeTop + 4}
            x2={slipX - (isTwoUp ? 7 : 10)}
            y2={listBottom + 4}
            stroke={palette.marginAccentStroke}
            strokeWidth={0.95}
          />
        ) : null}

        {/* Horizontal Vector Pencil Banner */}
        {renderVectorPencil({
          x: slipX + 2,
          y: pencilY,
          width: slipW - 4,
          height: pencilH,
          mode: palette.pencilMode,
        })}

        {/* Banner Title (with white halo outline on Sunny Pencil) */}
        {palette.titleHaloStroke ? (
          <text
            x={slipCenterX}
            y={titleY}
            fill={palette.titleHaloStroke}
            stroke={palette.titleHaloStroke}
            strokeWidth={isTwoUp ? 4.2 : 5}
            strokeLinejoin="round"
            fontFamily={palette.titleFont}
            fontSize={titleFontSize}
            fontWeight={700}
            letterSpacing={isTwoUp ? 1.4 : 2.2}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            {displayTitle}
          </text>
        ) : null}

        <text
          x={slipCenterX}
          y={titleY}
          fill={palette.titleFill}
          fontFamily={palette.titleFont}
          fontSize={titleFontSize}
          fontWeight={700}
          letterSpacing={isTwoUp ? 1.4 : 2.2}
          textAnchor="middle"
          dominantBaseline="alphabetic"
        >
          {displayTitle}
        </text>

        {/* Student Info Row: Name & Class */}
        <text
          x={slipX}
          y={infoY}
          fill={palette.headingFill}
          fontFamily={palette.bodyFont}
          fontSize={infoFontSize}
          fontWeight={700}
          dominantBaseline="alphabetic"
        >
          Name
        </text>
        <line
          x1={nameLineStart}
          y1={infoY + 1.5}
          x2={nameLineEnd}
          y2={infoY + 1.5}
          stroke={palette.infoRuleStroke}
          strokeWidth={0.85}
        />
        {studentName.trim() ? (
          <text
            x={nameLineStart + 3}
            y={infoY - 1}
            fill={palette.itemTextFill}
            fontFamily={palette.bodyFont}
            fontSize={infoFontSize}
            fontWeight={400}
            dominantBaseline="alphabetic"
          >
            {clampText(studentName, maxNameChars)}
          </text>
        ) : null}

        <text
          x={classX}
          y={infoY}
          fill={palette.headingFill}
          fontFamily={palette.bodyFont}
          fontSize={infoFontSize}
          fontWeight={700}
          dominantBaseline="alphabetic"
        >
          Class
        </text>
        <line
          x1={classLineStart}
          y1={infoY + 1.5}
          x2={classLineEnd}
          y2={infoY + 1.5}
          stroke={palette.infoRuleStroke}
          strokeWidth={0.85}
        />
        {studentClass.trim() ? (
          <text
            x={classLineStart + 3}
            y={infoY - 1}
            fill={palette.itemTextFill}
            fontFamily={palette.bodyFont}
            fontSize={infoFontSize}
            fontWeight={400}
            dominantBaseline="alphabetic"
          >
            {clampText(studentClass, maxClassChars)}
          </text>
        ) : null}

        {/* Optional subtle header rule on Notebook Grid */}
        {palette.headerDividerStroke ? (
          <line
            x1={slipX}
            y1={infoY + 8}
            x2={slipRight}
            y2={infoY + 8}
            stroke={palette.headerDividerStroke}
            strokeWidth={0.75}
          />
        ) : null}

        {/* Table Column Headers: Checkmark | Qty | Task Header */}
        <polyline
          points={`${checkCx - 3.6},${checkCy + 0.4} ${checkCx - 1},${checkCy + 3.2} ${checkCx + 4.2},${checkCy - 3.1}`}
          fill="none"
          stroke={palette.headingFill}
          strokeWidth={1.55}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {showQtyColumn ? (
          <text
            x={qtyX + qtyW / 2}
            y={colHeaderY}
            fill={palette.headingFill}
            fontFamily={palette.bodyFont}
            fontSize={isTwoUp ? 9.2 : 10.5}
            fontWeight={700}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            Qty
          </text>
        ) : null}

        <text
          x={itemX}
          y={colHeaderY}
          fill={palette.headingFill}
          fontFamily={palette.bodyFont}
          fontSize={isTwoUp ? 9.2 : 10.5}
          fontWeight={700}
          dominantBaseline="alphabetic"
        >
          {displayTaskHeader}
        </text>

        {/* Checklist Rows */}
        {Array.from({ length: rowCount }, (_, rowIdx) => {
          const lineY = rowsTop + (rowIdx + 1) * rowPitch - 2.5;
          const boxY = lineY - boxSize;
          const rowItem = items[rowIdx];

          return (
            <g key={rowIdx}>
              {/* Square Checkbox */}
              <rect
                x={slipX}
                y={boxY}
                width={boxSize}
                height={boxSize}
                rx={1.2}
                ry={1.2}
                fill={palette.checkboxFill}
                stroke={palette.checkboxStroke ?? 'none'}
                strokeWidth={palette.checkboxStrokeWidth}
              />

              {/* Qty Underline + Optional Value */}
              {showQtyColumn ? (
                <>
                  <line
                    x1={qtyX}
                    y1={lineY}
                    x2={qtyX + qtyW}
                    y2={lineY}
                    stroke={palette.ruleStroke}
                    strokeWidth={0.75}
                  />
                  {rowItem?.qty ? (
                    <text
                      x={qtyX + qtyW / 2}
                      y={lineY - 3}
                      fill={palette.itemTextFill}
                      fontFamily={palette.bodyFont}
                      fontSize={rowFontSize}
                      fontWeight={600}
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                    >
                      {clampText(rowItem.qty, maxQtyChars)}
                    </text>
                  ) : null}
                </>
              ) : null}

              {/* Item Underline + Optional Text */}
              <line
                x1={itemX}
                y1={lineY}
                x2={slipRight}
                y2={lineY}
                stroke={palette.ruleStroke}
                strokeWidth={0.75}
              />
              {rowItem?.text ? (
                <text
                  x={itemX + 2}
                  y={lineY - 3}
                  fill={palette.itemTextFill}
                  fontFamily={palette.bodyFont}
                  fontSize={rowFontSize}
                  fontWeight={400}
                  dominantBaseline="alphabetic"
                >
                  {clampText(rowItem.text, maxItemChars)}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <div
      className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
    >
      <svg
        ref={(el) => onRegisterSvg(0, el)}
        xmlns="http://www.w3.org/2000/svg"
        width={widthPt}
        height={heightPt}
        viewBox={`0 0 ${widthPt} ${heightPt}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-auto block"
        role="img"
        aria-label={`${displayTitle} printable school checklist`}
      >
        {/* Full-bleed flat sheet background */}
        <rect x={0} y={0} width={widthPt} height={heightPt} fill={palette.pageFill} />

        {/* 2-Up Vertical Dashed Cut Line */}
        {isTwoUp && showCutGuides ? (
          <line
            x1={centerX}
            y1={22}
            x2={centerX}
            y2={showFreeWatermark ? heightPt - 48 : heightPt - 22}
            stroke={palette.cutLineStroke}
            strokeWidth={1.15}
            strokeDasharray="5 5"
          />
        ) : null}

        {/* Rendered Checklist Slip(s) */}
        {slips.map((slip) => renderSlip(slip.x, slip.width, slip.key))}

        {/* Conditional Free-Tier Centered Footer Watermark (Never on Pro themes or Pro tier) */}
        {showFreeWatermark ? (
          <text
            x={centerX}
            y={watermarkY}
            fill="#94A3B8"
            fontFamily={palette.bodyFont}
            fontSize={7.5}
            fontWeight={400}
            letterSpacing={0.4}
            textAnchor="middle"
            dominantBaseline="alphabetic"
          >
            PrintReadyTool.com
          </text>
        ) : null}
      </svg>
    </div>
  );
}
