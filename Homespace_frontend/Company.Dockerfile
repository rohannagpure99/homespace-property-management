FROM node:22-bookworm-slim AS build
WORKDIR /site
COPY package*.json ./
COPY business-server/package*.json ./business-server/
RUN npm ci && npm ci --prefix business-server
COPY . .
RUN node --test business-server/*.test.mjs && VITE_COMPANY_ONLY=true npm run build

FROM node:22-bookworm-slim
WORKDIR /site
ENV NODE_ENV=production COMPANY_STORAGE=/data BIND_ADDRESS=0.0.0.0 PORT=4178
COPY --from=build /site/dist ./dist
COPY --from=build /site/business-server ./business-server
COPY --from=build /site/src/superadmin/businessDemo.js ./src/superadmin/businessDemo.js
COPY --from=build /site/package.json ./package.json
RUN mkdir /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 4178
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:4178/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","business-server/company-site.mjs"]
