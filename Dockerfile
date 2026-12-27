FROM node:22-slim AS web
WORKDIR /src
COPY studio/package*.json studio/
COPY web/package*.json web/
RUN npm ci --prefix studio && npm ci --prefix web
COPY studio studio
COPY web web
RUN npm run build --prefix web

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY api/*.csproj .
RUN dotnet restore
COPY api .
RUN dotnet publish -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /app .
COPY --from=web /src/web/dist wwwroot
RUN mkdir /data && chown app /data
ENV Data__Directory=/data
VOLUME /data
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "Portfolio.Api.dll"]
