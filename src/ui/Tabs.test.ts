import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { tabForKey, Tabs } from './Tabs';

describe('tabForKey', () => {
  it('steps with the left and right arrows, wrapping around', () => {
    expect(tabForKey('ArrowRight', 0, 3)).toBe(1);
    expect(tabForKey('ArrowRight', 2, 3)).toBe(0);
    expect(tabForKey('ArrowLeft', 2, 3)).toBe(1);
    expect(tabForKey('ArrowLeft', 0, 3)).toBe(2);
  });

  it('jumps to the ends with Home and End, and leaves other keys alone', () => {
    expect(tabForKey('Home', 2, 3)).toBe(0);
    expect(tabForKey('End', 0, 3)).toBe(2);
    for (const key of ['ArrowDown', 'ArrowUp', 'Escape', 'Tab', 'Enter', ' ']) expect(tabForKey(key, 0, 3)).toBeNull();
  });
});

describe('Tabs', () => {
  const tabs = [
    { id: 'a', label: 'First' },
    { id: 'b', label: 'Second' },
  ];
  const html = renderToStaticMarkup(createElement(Tabs, { label: 'Things', tabs, selected: 'b', onSelect: () => {}, children: 'content' }));
  const tag = (text: string) => html.match(new RegExp(`<button[^>]*>${text}</button>`))![0];
  const attr = (element: string, name: string) => element.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

  it('marks the selected tab, the only one the Tab key stops on', () => {
    expect(html).toContain('role="tablist" aria-label="Things"');
    expect([attr(tag('First'), 'aria-selected'), attr(tag('First'), 'tabindex')]).toEqual(['false', '-1']);
    expect([attr(tag('Second'), 'aria-selected'), attr(tag('Second'), 'tabindex')]).toEqual(['true', '0']);
  });

  it('ties the selected tab and its panel together', () => {
    const panel = html.match(/<div[^>]*role="tabpanel"[^>]*>/)![0];
    expect(attr(panel, 'id')).toBeTruthy();
    expect(attr(tag('Second'), 'aria-controls')).toBe(attr(panel, 'id'));
    expect(attr(panel, 'aria-labelledby')).toBe(attr(tag('Second'), 'id'));
    // The other tab's panel isn't on the page.
    expect(attr(tag('First'), 'aria-controls')).toBeUndefined();
  });
});

describe('Tabs notes', () => {
  it("shows a tab's count beside its label only while it is open, with its own words for screen readers", () => {
    const tabs = [
      { id: 'a', label: 'First', note: { text: '3 / 9', label: '3 of 9 found' } },
      { id: 'b', label: 'Second', note: { text: '1 / 2', label: '1 of 2 found' } },
    ];
    const html = renderToStaticMarkup(createElement(Tabs, { label: 'Things', tabs, selected: 'a', onSelect: () => {}, children: 'content' }));
    expect(html).toContain('First <span class="tab-note" aria-hidden="true">3 / 9</span><span class="sr-only">3 of 9 found</span></button>');
    expect(html).not.toContain('1 / 2');
    expect(html).not.toContain('1 of 2 found');
  });
});
