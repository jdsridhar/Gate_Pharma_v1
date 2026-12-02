'use client';

import React, { useState } from 'react';
import Modal from './Modal';
import { ZoomIn, Atom, Image as ImageIcon } from 'lucide-react';

interface ChemicalStructureViewerProps {
  structureType?: 
    | 'BETA_LACTAM' 
    | 'BENZODIAZEPINE' 
    | 'PHENOTHIAZINE' 
    | 'STEROID' 
    | 'INDOLE' 
    | 'PURINE' 
    | 'PYRIDINE' 
    | 'SALICYLIC_ACID'
    | 'CUSTOM_SVG';
  structureSvg?: string;
  mediaUrl?: string;
  caption?: string;
  className?: string;
}

export default function ChemicalStructureViewer({
  structureType,
  mediaUrl,
  caption,
  className = '',
}: ChemicalStructureViewerProps) {
  const [isZoomed, setIsZoomed] = useState(false);

  if (!structureType && !mediaUrl) {
    return null;
  }

  const renderVectorStructure = () => {
    switch (structureType) {
      case 'BETA_LACTAM':
        // Penicillin core: 4-membered beta-lactam fused to 5-membered thiazolidine ring
        return (
          <svg viewBox="0 0 320 180" className="w-full max-w-[280px] h-auto text-slate-800">
            <title>Penicillin Beta-Lactam Core</title>
            {/* Beta-lactam 4-membered ring */}
            <rect x="70" y="55" width="60" height="60" rx="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <line x1="70" y1="55" x2="45" y2="40" stroke="currentColor" strokeWidth="2.5" />
            <text x="32" y="38" className="text-xs font-bold fill-rose-600">O=</text>
            
            {/* Carbonyl on beta-lactam C=O */}
            <line x1="70" y1="115" x2="52" y2="135" stroke="currentColor" strokeWidth="2.5" />
            <text x="38" y="148" className="text-xs font-bold fill-rose-600">=O</text>

            {/* Fused Nitrogen */}
            <circle cx="130" cy="115" r="9" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="126" y="119" className="text-[11px] font-bold fill-indigo-700">N</text>

            {/* Thiazolidine 5-membered ring (fused at C-N bond) */}
            <path
              d="M 130 55 L 180 40 L 210 85 L 175 125 L 130 115"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            {/* Sulfur in thiazolidine */}
            <circle cx="180" cy="40" r="9" className="fill-amber-100 stroke-amber-600" strokeWidth="2" />
            <text x="176" y="44" className="text-[11px] font-bold fill-amber-700">S</text>

            {/* Gem-dimethyl groups at C2 */}
            <line x1="210" y1="85" x2="245" y2="70" stroke="currentColor" strokeWidth="2" />
            <text x="248" y="73" className="text-[10px] font-bold fill-slate-600">CH₃</text>
            <line x1="210" y1="85" x2="245" y2="100" stroke="currentColor" strokeWidth="2" />
            <text x="248" y="103" className="text-[10px] font-bold fill-slate-600">CH₃</text>

            {/* Carboxylic acid group at C3 */}
            <line x1="175" y1="125" x2="195" y2="155" stroke="currentColor" strokeWidth="2" />
            <text x="195" y="165" className="text-[10px] font-bold fill-rose-700">COOH</text>

            {/* Acylamino sidechain R-CONH- */}
            <line x1="70" y1="55" x2="80" y2="30" stroke="currentColor" strokeWidth="2" />
            <text x="75" y="24" className="text-[10px] font-bold fill-sky-700">R-CONH-</text>

            {/* Annotations */}
            <rect x="62" y="80" width="38" height="18" rx="4" className="fill-rose-50 stroke-rose-200" strokeWidth="1" />
            <text x="65" y="93" className="text-[9px] font-bold fill-rose-700">β-Lactam</text>
            <rect x="155" y="78" width="50" height="18" rx="4" className="fill-indigo-50 stroke-indigo-200" strokeWidth="1" />
            <text x="159" y="91" className="text-[9px] font-bold fill-indigo-700">Thiazolidine</text>
          </svg>
        );

      case 'BENZODIAZEPINE':
        // Benzene ring fused to 7-membered diazepine ring
        return (
          <svg viewBox="0 0 300 180" className="w-full max-w-[270px] h-auto text-slate-800">
            <title>Benzodiazepine Nucleus</title>
            {/* Benzene Ring A */}
            <polygon points="60,40 100,40 120,75 100,110 60,110 40,75" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="80" cy="75" r="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x="76" y="80" className="text-xs font-bold fill-slate-400">A</text>

            {/* Fused 7-membered diazepine ring B */}
            <path
              d="M 100 40 L 150 30 L 185 65 L 180 115 L 140 135 L 100 110"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <text x="135" y="85" className="text-xs font-bold fill-indigo-400">B</text>

            {/* Nitrogen atoms at positions 1 and 4 */}
            <circle cx="150" cy="30" r="9" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="146" y="34" className="text-[11px] font-bold fill-indigo-700">N₁</text>

            <circle cx="180" cy="115" r="9" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="176" y="119" className="text-[11px] font-bold fill-indigo-700">N₄</text>

            {/* Carbonyl at position 2 */}
            <line x1="185" y1="65" x2="215" y2="65" stroke="currentColor" strokeWidth="2" />
            <text x="218" y="70" className="text-xs font-bold fill-rose-600">=O</text>

            {/* Phenyl ring C at position 5 */}
            <line x1="140" y1="135" x2="140" y2="155" stroke="currentColor" strokeWidth="2" />
            <rect x="110" y="155" width="60" height="20" rx="4" className="fill-amber-50 stroke-amber-300" strokeWidth="1" />
            <text x="115" y="169" className="text-[10px] font-bold fill-amber-800">5-Phenyl (C)</text>

            {/* Chlorine at position 7 */}
            <line x1="40" y1="75" x2="15" y2="75" stroke="currentColor" strokeWidth="2" />
            <text x="2" y="79" className="text-[11px] font-bold fill-emerald-700">7-Cl</text>
          </svg>
        );

      case 'PHENOTHIAZINE':
        // Tricyclic ring system (6-6-6 with S and N)
        return (
          <svg viewBox="0 0 320 160" className="w-full max-w-[280px] h-auto text-slate-800">
            <title>Phenothiazine Nucleus</title>
            {/* Ring 1 (Benzene Left) */}
            <polygon points="50,45 85,45 102,75 85,105 50,105 33,75" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="68" cy="75" r="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />

            {/* Central Ring (Thiazine) */}
            <path d="M 85 45 L 140 45 L 175 45" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M 85 105 L 140 105 L 175 105" fill="none" stroke="currentColor" strokeWidth="2.5" />

            {/* Sulfur at pos 5 */}
            <circle cx="130" cy="45" r="9" className="fill-amber-100 stroke-amber-600" strokeWidth="2" />
            <text x="126" y="49" className="text-[11px] font-bold fill-amber-700">S₅</text>

            {/* Nitrogen at pos 10 */}
            <circle cx="130" cy="105" r="9" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="125" y="109" className="text-[11px] font-bold fill-indigo-700">N₁₀</text>

            {/* Sidechain at N10 */}
            <line x1="130" y1="114" x2="130" y2="145" stroke="currentColor" strokeWidth="2.5" />
            <text x="110" y="155" className="text-[10px] font-bold fill-sky-700">-(CH₂)₃-N(CH₃)₂</text>

            {/* Ring 3 (Benzene Right) */}
            <polygon points="175,45 210,45 227,75 210,105 175,105 158,75" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="193" cy="75" r="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />

            {/* 2-position substituent */}
            <line x1="227" y1="75" x2="255" y2="75" stroke="currentColor" strokeWidth="2" />
            <text x="258" y="79" className="text-[11px] font-bold fill-emerald-700">2-Cl / CF₃</text>
          </svg>
        );

      case 'STEROID':
        // Cyclopentanoperhydrophenanthrene (A-B-C-D rings)
        return (
          <svg viewBox="0 0 320 180" className="w-full max-w-[280px] h-auto text-slate-800">
            <title>Steroid Nucleus (CPPP)</title>
            {/* Ring A */}
            <polygon points="40,90 65,75 90,90 90,120 65,135 40,120" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="61" y="110" className="text-xs font-bold fill-slate-400">A</text>

            {/* Ring B */}
            <polygon points="90,90 115,75 140,90 140,120 115,135 90,120" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="111" y="110" className="text-xs font-bold fill-slate-400">B</text>

            {/* Ring C */}
            <polygon points="115,75 140,60 165,75 165,105 140,90 115,75" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="136" y="85" className="text-xs font-bold fill-slate-400">C</text>

            {/* Ring D (5-membered cyclopentane) */}
            <polygon points="165,75 195,65 215,90 195,115 165,105" fill="none" stroke="currentColor" strokeWidth="2" />
            <text x="184" y="93" className="text-xs font-bold fill-indigo-500">D</text>

            {/* C17 Sidechain */}
            <line x1="215" y1="90" x2="245" y2="80" stroke="currentColor" strokeWidth="2" />
            <text x="248" y="84" className="text-[10px] font-bold fill-rose-600">C17-Sidechain</text>

            {/* Angular Methyls C18 & C19 */}
            <line x1="140" y1="60" x2="140" y2="35" stroke="currentColor" strokeWidth="2" />
            <text x="134" y="30" className="text-[9px] font-bold fill-sky-700">C19</text>

            <line x1="165" y1="75" x2="165" y2="50" stroke="currentColor" strokeWidth="2" />
            <text x="160" y="45" className="text-[9px] font-bold fill-sky-700">C18</text>

            <rect x="25" y="150" width="220" height="20" rx="4" className="fill-slate-100 stroke-slate-200" strokeWidth="1" />
            <text x="32" y="164" className="text-[9px] font-bold fill-slate-700">Cyclopentanoperhydrophenanthrene (17 carbons)</text>
          </svg>
        );

      case 'INDOLE':
        // Benzene fused to pyrrole
        return (
          <svg viewBox="0 0 260 140" className="w-full max-w-[220px] h-auto text-slate-800">
            <title>Indole Ring</title>
            {/* Benzene */}
            <polygon points="50,30 90,30 110,65 90,100 50,100 30,65" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="70" cy="65" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            {/* Pyrrole */}
            <polygon points="90,30 140,40 155,75 125,100 90,100" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="125" cy="100" r="8" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="121" y="104" className="text-[10px] font-bold fill-indigo-700">NH</text>
            <text x="95" y="125" className="text-[9px] font-semibold text-slate-500 fill-slate-500">Indole Core (Reserpine/Tryptophan)</text>
          </svg>
        );

      case 'PURINE':
        // Fused Pyrimidine + Imidazole
        return (
          <svg viewBox="0 0 280 150" className="w-full max-w-[240px] h-auto text-slate-800">
            <title>Purine Nucleus</title>
            {/* Pyrimidine ring with N1 and N3 */}
            <polygon points="60,35 100,35 120,70 100,105 60,105 40,70" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="60" cy="35" r="7" className="fill-indigo-100 stroke-indigo-600" strokeWidth="1.5" />
            <text x="57" y="38" className="text-[9px] font-bold fill-indigo-700">N₁</text>
            <circle cx="60" cy="105" r="7" className="fill-indigo-100 stroke-indigo-600" strokeWidth="1.5" />
            <text x="57" y="108" className="text-[9px] font-bold fill-indigo-700">N₃</text>
            
            {/* Imidazole ring with N7 and N9 */}
            <polygon points="100,35 145,45 160,80 130,105 100,105" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="145" cy="45" r="7" className="fill-indigo-100 stroke-indigo-600" strokeWidth="1.5" />
            <text x="142" y="48" className="text-[9px] font-bold fill-indigo-700">N₇</text>
            <circle cx="130" cy="105" r="7" className="fill-indigo-100 stroke-indigo-600" strokeWidth="1.5" />
            <text x="127" y="108" className="text-[9px] font-bold fill-indigo-700">N₉</text>
            <text x="65" y="130" className="text-[9px] font-semibold fill-slate-600">Purine (Caffeine, Theophylline, Adenine)</text>
          </svg>
        );

      case 'PYRIDINE':
        return (
          <svg viewBox="0 0 200 140" className="w-full max-w-[170px] h-auto text-slate-800">
            <title>Pyridine</title>
            <polygon points="80,25 120,25 140,65 120,105 80,105 60,65" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="100" cy="65" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx="100" cy="105" r="8" className="fill-indigo-100 stroke-indigo-600" strokeWidth="2" />
            <text x="96" y="109" className="text-[10px] font-bold fill-indigo-700">N</text>
            <text x="60" y="130" className="text-[9px] font-semibold fill-slate-600">Pyridine (Isoniazid, Niacin)</text>
          </svg>
        );

      case 'SALICYLIC_ACID':
        return (
          <svg viewBox="0 0 260 160" className="w-full max-w-[220px] h-auto text-slate-800">
            <title>Salicylic Acid / Aspirin</title>
            <polygon points="60,40 100,40 120,75 100,110 60,110 40,75" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="80" cy="75" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
            {/* C1 COOH */}
            <line x1="100" y1="40" x2="135" y2="25" stroke="currentColor" strokeWidth="2" />
            <text x="140" y="28" className="text-[11px] font-bold fill-rose-600">-COOH (C1)</text>
            {/* C2 OH / OCOCH3 */}
            <line x1="120" y1="75" x2="155" y2="75" stroke="currentColor" strokeWidth="2" />
            <text x="158" y="79" className="text-[11px] font-bold fill-indigo-600">-OCOCH₃ / -OH (C2)</text>
            <text x="50" y="138" className="text-[9px] font-semibold fill-slate-600">2-Acetoxybenzoic acid (Aspirin)</text>
          </svg>
        );

      default:
        return null;
    }
  };

  return (
    <div className={`my-3 p-3.5 bg-slate-50 border border-slate-200/90 rounded-2xl ${className}`}>
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 text-xs font-semibold text-slate-600">
        <div className="flex items-center gap-1.5">
          {structureType ? (
            <>
              <Atom className="w-4 h-4 text-indigo-600" />
              <span>Chemical Structure / Formula</span>
            </>
          ) : (
            <>
              <ImageIcon className="w-4 h-4 text-sky-600" />
              <span>Diagram / Scientific Exhibit</span>
            </>
          )}
        </div>

        <button
          onClick={() => setIsZoomed(true)}
          className="flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-bold bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs hover:bg-slate-50 transition-all"
        >
          <ZoomIn className="w-3.5 h-3.5" />
          <span>Enlarge</span>
        </button>
      </div>

      {/* Main Structure / Media Render */}
      <div className="py-2 flex flex-col items-center justify-center">
        {structureType && (
          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-2xs flex items-center justify-center w-full max-w-sm">
            {renderVectorStructure()}
          </div>
        )}

        {mediaUrl && (
          <div className="mt-2 w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaUrl}
              alt={caption || 'Question exhibit'}
              className="w-full h-auto max-h-56 object-contain mx-auto"
              loading="lazy"
            />
          </div>
        )}

        {caption && (
          <p className="mt-2 text-center text-xs font-medium text-slate-500 italic">
            {caption}
          </p>
        )}
      </div>

      {/* Lightbox Zoom Modal */}
      {isZoomed && (
        <Modal title={caption || 'Structure / exhibit inspection'} onClose={() => setIsZoomed(false)}>
          <div className="p-4 bg-slate-50 rounded-2xl flex flex-col items-center gap-5">
            {structureType && renderVectorStructure()}
            {/* Images use the authored URL without a server-side fetch proxy. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {mediaUrl && <img src={mediaUrl} alt={caption || 'Question exhibit'} className="max-h-[65vh] w-auto object-contain" />}
          </div>
        </Modal>
      )}

    </div>
  );
}
