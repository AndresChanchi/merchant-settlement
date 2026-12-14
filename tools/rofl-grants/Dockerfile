FROM docker.io/library/debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-cryptography ca-certificates && rm -rf /var/lib/apt/lists/* && install -d -o 10001 -g 10001 -m 0700 /data
WORKDIR /app
COPY --chmod=0444 gateway.py test_gateway.py ./
USER 10001:10001
RUN python3 -IB -m unittest discover -s /app -p 'test_gateway.py'
EXPOSE 8080
ENTRYPOINT ["python3","-IB","/app/gateway.py"]
