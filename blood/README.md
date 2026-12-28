# Shelby's Garden (Blood)

Self-hosted household garden app. SQLite on disk, HTML at `/supplies`, JSON at `/api/supplies`.

```sh
blood check
blood test
blood build -o ./garden
PORT=8080 GARDEN_DB=garden.sqlite ./garden
```

`SPROUT_API_TOKEN`, when set, is required as `Authorization: Bearer …` on every `/api/*` route.

Supply `status` is `needed`, `ordered`, or `have`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Grow lights","qty":1,"status":"ordered"}' \
  http://127.0.0.1:8080/api/supplies

curl -sS -X PATCH -H "Authorization: Bearer $SPROUT_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"have"}' \
  http://127.0.0.1:8080/api/supplies/1
```
