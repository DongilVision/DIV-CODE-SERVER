# 1) 빌드: 의존성 설치 + Next.js standalone 번들
FROM node:20-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2) 실행: standalone 결과물만 복사
FROM node:20-slim AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=9000 \
    TZ=Asia/Seoul
WORKDIR /app

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# 마이그레이션 실행기와 SQL (mysql2 는 standalone node_modules 에 포함됨)
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/db/migrations ./db/migrations

# SSO 서명 개인키는 /app/data (compose 에서 호스트 폴더로 연결)
RUN mkdir -p /app/data/sso
VOLUME /app/data

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

EXPOSE 9000
# 시작할 때 마이그레이션을 먼저 적용하고 서버를 띄운다
CMD ["sh", "-c", "node scripts/migrate.mjs && node server.js"]
