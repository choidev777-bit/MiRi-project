Filter/search field for staff lists & tables. Leading search glyph, clear (✕) button when filled, Enter→`onSubmit`, Esc→`onClear`.

```jsx
<SearchInput value={q} onChange={e => setQ(e.target.value)}
  onClear={() => setQ('')} onSubmit={runSearch} placeholder="이름·지점 검색" />
```

Use above a DataTable or queue to filter. Keyboard-complete; pair with `FormField` if it needs a visible label.
