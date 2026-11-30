"""Opt-in benchmark: invokes only the read-only volume test, never the full test suite."""
from pathlib import Path
import os
import re
import subprocess
import sys

repo = Path(__file__).resolve().parents[3]
label = sys.argv[1] if len(sys.argv) > 1 else "lectura"
if not re.fullmatch(r"[a-zA-Z0-9_-]{1,40}", label):
    raise SystemExit("Etiqueta invalida: usar hasta 40 letras, numeros, guiones o guiones bajos.")

private_file = repo / "backend/application-local.properties"
if not private_file.is_file():
    raise SystemExit("Configurar primero backend/application-local.properties en privado.")
props = {}
for line in private_file.read_text(encoding="utf-8-sig").splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        key, value = line.split("=", 1)
        props[key.strip()] = value.strip()

env = os.environ.copy()
env.update(
    TEST_DB_URL=props["spring.datasource.url"],
    TEST_DB_USER=props["spring.datasource.username"],
    TEST_DB_PASSWORD=props["spring.datasource.password"],
    STOCKGUARD_PERFORMANCE="1",
    SPRING_PROFILES_ACTIVE="test",
)
fallback_java = Path("C:/Program Files/Java/jdk-21.0.10")
if not env.get("JAVA_HOME") and fallback_java.is_dir():
    env["JAVA_HOME"] = str(fallback_java)
command = ["cmd.exe", "/c", "mvnw.cmd"] if os.name == "nt" else ["sh", "mvnw"]
command += ["-o", "-q", "-Dtest=ConsultasVolumenReadOnlyTest", "test"]
logs = repo / "backend/target/rendimiento"
logs.mkdir(parents=True, exist_ok=True)
log = logs / f"{label}.log"
with log.open("w", encoding="utf-8") as stream:
    result = subprocess.run(command, cwd=repo / "backend", env=env,
                            stdout=stream, stderr=subprocess.STDOUT)
for line in log.read_text(encoding="utf-8").splitlines():
    if line.startswith("PERF ") or "[ERROR]" in line:
        print(line)
print("Resultado:", result.returncode, "- registro privado:", log)
raise SystemExit(result.returncode)
