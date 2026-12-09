import { menus, fallback } from './model.js';

export function defaultLabels(menu) {
  return Object.fromEntries(menus[menu].filter(name => name !== fallback).map(name => [name, name]));
}
export function categoryLabel(labels, id) {
  return Object.hasOwn(labels, id) ? labels[id] : fallback;
}
export function categoryEntries(labels) {
  return [...Object.entries(labels), [fallback, fallback]];
}
