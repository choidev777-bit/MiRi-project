# RegionMap — 사용 프롬프트

시·군 choropleth 지도 (관제실 규약):
- 값 없는 구역은 **dim 회색**, 값 있는 구역만 신호색(1 watch · 2 caution · 3+ risk).
- **지역명은 지도 안에 쓰지 않는다** — 호버 시 `이름 · 건수` 툴팁. 구역 위엔 건수 숫자만.
- viewBox 320×300. 전북·광주·전남 실경계 데이터는 루트의 `region-maps.js`(`window.MIRI_REGION_MAPS.JB/GJ/JN`) — 통계청 2013 시군구 GeoJSON 근사, 등적투영 + bbox 중앙정렬.

```jsx
<script src="region-maps.js"></script>
<RegionMap map={window.MIRI_REGION_MAPS.JB} values={{ '전주': 3, '익산': 2, '군산': 1 }} />
```

여러 도를 전환하려면 카드 상단 오른쪽에 ‹ 도이름 › 화살표 스위처를 두는 패턴을 따른다(직원 데모 참고).
