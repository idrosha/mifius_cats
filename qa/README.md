# mythfel-qa — приёмка soft launch (§13)

Роль: `qa`. SSOT: `docs/FULL-SPEC.md` §13 (+ §1 скоуп, §11 события — только для контекста багов).  
Скилл: `docs/skills/qa.md`. **Не** пилит фичи.

| Артефакт | Назначение |
|---|---|
| `ACCEPTANCE.md` | Чеклист §13.1–§13.10 + статус Auto / Manual / Blocked |
| `run-acceptance.sh` | Харнесс §13: пакеты + `gate/` |
| `SOFT_LAUNCH.md` | Phase 4 in-repo gate (§14) |
| `DEVICE_SMOKE.md` | How-to LocalSmoke + ручной smoke §13 на устройстве + geo |
| `run-local-smoke.sh` | CDN stub + battle/devapi + Mythfel.LocalSmoke (без Unity/secrets) |
| `run-soft-launch.sh` | Phase 4: §13 + CDN stub + geo example |
| `gate/` | Узкие Go-проверки SSOT-чисел/i18n/CDN stub |
| `BUG_TEMPLATE.md` | Шаблон бага с battleId / seed / replay |
| `../docs/prompts/qa-integrity-no-dupe.md` | Промпт: нельзя дублировать / отказ на запрете |
| `gate/integrity_no_dupe_smoke.mjs` | Smoke once-only грантов, unique SKU, reject повторов |

```bash
# из корня репо
./qa/run-acceptance.sh
./qa/run-soft-launch.sh
./qa/run-local-smoke.sh    # runnable path до Unity/mobile
```

Ожидание: exit `0` если все **запускаемые** автогейты зелёные.  
Автогейт §13.1–§13.10 закрыт (client Tutorial/Locale/Replay/Soon при наличии .NET).  
Phase 4 in-repo: + CDN stub smoke + geo example.  
LocalSmoke закрывает presenter-петлю без Editor; device rows — MANUAL (нужен Unity build).

## DoD slice

- Чеклист 1:1 с FULL-SPEC §13
- Автогейты: limits/pass, pity hard80, IAP sandbox yarn→jar, illegal play, golden Двор, PvP replay, Tutorial &lt;10m, SetLocale RU/EN, LiveOps, i18n ru+en
- Client (`dotnet test`) — Tutorial + Locale + ReplayList + Soon; опционально SKIP без SDK
- Soft-launch **автогейт** зелёный; MANUAL Unity Play / device smoke — `DEVICE_SMOKE.md`

## Не пилит qa

Реализация фич (`battle/` replay, `backend/` economy), Unity UI, прод CDN keys.
