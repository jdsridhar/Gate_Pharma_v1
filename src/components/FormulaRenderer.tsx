'use client';

import React from 'react';
import katex from 'katex';

interface FormulaRendererProps {
  text: string;
  className?: string;
  asBlock?: boolean;
}

export default function FormulaRenderer({
  text,
  className = '',
  asBlock = false,
}: FormulaRendererProps) {
  if (!text) return null;

  // Check if string contains LaTeX delimiters: $$...$$, $...$, or \(...\)
  const hasLatex = /\$\$[\s\S]+?\$\$|\$[^$]+?\$|\\\([\s\S]+?\\\)/.test(text);

  if (!hasLatex) {
    return <span className={className}>{text}</span>;
  }

  // Tokenize string by $$...$$, $...$, and \(...\)
  const tokens: { type: 'text' | 'inline-math' | 'block-math'; content: string }[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    // Check for block math $$...$$
    const blockMatch = remaining.match(/^([\s\S]*?)\$\$([\s\S]+?)\$\$([\s\S]*)$/);
    // Check for inline math $...$
    const inlineMatch = remaining.match(/^([\s\S]*?)\$([^$\n]+?)\$([\s\S]*)$/);
    // Check for \(...\)
    const parenMatch = remaining.match(/^([\s\S]*?)\\\(([\s\S]+?)\\\)([\s\S]*)$/);

    // Find the earliest match
    const matches: { index: number; type: 'inline-math' | 'block-math'; math: string; fullLen: number }[] = [];

    if (blockMatch && blockMatch.index !== undefined) {
      const prefix = blockMatch[1];
      matches.push({
        index: prefix.length,
        type: 'block-math',
        math: blockMatch[2],
        fullLen: blockMatch[2].length + 4,
      });
    }

    if (inlineMatch && inlineMatch.index !== undefined) {
      const prefix = inlineMatch[1];
      matches.push({
        index: prefix.length,
        type: 'inline-math',
        math: inlineMatch[2],
        fullLen: inlineMatch[2].length + 2,
      });
    }

    if (parenMatch && parenMatch.index !== undefined) {
      const prefix = parenMatch[1];
      matches.push({
        index: prefix.length,
        type: 'inline-math',
        math: parenMatch[2],
        fullLen: parenMatch[2].length + 4,
      });
    }

    if (matches.length === 0) {
      tokens.push({ type: 'text', content: remaining });
      break;
    }

    // Sort by earliest match
    matches.sort((a, b) => a.index - b.index);
    const earliest = matches[0];

    // Push preceding text if any
    if (earliest.index > 0) {
      tokens.push({ type: 'text', content: remaining.slice(0, earliest.index) });
    }

    // Push the math token
    tokens.push({ type: earliest.type, content: earliest.math });

    // Advance remaining
    remaining = remaining.slice(earliest.index + earliest.fullLen);
  }

  return (
    <span className={`inline-block leading-relaxed ${className}`}>
      {tokens.map((token, idx) => {
        if (token.type === 'text') {
          return <span key={idx}>{token.content}</span>;
        }

        const isBlock = token.type === 'block-math' || asBlock;
        let html = '';
        try {
          html = katex.renderToString(token.content, {
            displayMode: isBlock,
            throwOnError: false,
          });
        } catch {
          return (
            <code key={idx} className="bg-slate-100 px-1 py-0.5 rounded text-xs font-mono text-indigo-700">
              {token.content}
            </code>
          );
        }

        return isBlock ? (
          <span
            key={idx}
            className="block my-3 overflow-x-auto py-2 px-4 rounded-xl bg-slate-50 border border-slate-200/80 text-center shadow-2xs"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <span
            key={idx}
            className="inline-block px-1 align-baseline text-indigo-950 font-serif"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}
