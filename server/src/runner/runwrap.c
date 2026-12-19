/*
 * runwrap - minimal sandbox launcher for untrusted student programs.
 *
 * Usage: runwrap --report FILE [--cpu SEC] [--mem MB] [--fsize KB] [--nproc N]
 *                [--wall MS] [--uid U --gid G] [--nonet] -- PROGRAM [ARGS...]
 *
 * The child: new process group, optional new network namespace (no interfaces
 * = no network), resource limits, privileges dropped to uid/gid, then exec.
 * The parent: enforces a wall-clock timeout (SIGKILL to the whole group) and
 * writes "exit=<code> signal=<sig> maxrss_kb=<kb> cpu_ms=<ms> wall_ms=<ms>
 * timeout=<0|1>" to the report file.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <grp.h>
#include <sched.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static long now_ms(void) {
  struct timespec ts;
  clock_gettime(CLOCK_MONOTONIC, &ts);
  return ts.tv_sec * 1000L + ts.tv_nsec / 1000000L;
}

static void set_limit(int res, rlim_t v) {
  struct rlimit rl = {v, v};
  if (setrlimit(res, &rl) != 0) { perror("setrlimit"); _exit(120); }
}

int main(int argc, char **argv) {
  const char *report = NULL;
  long cpu = 0, mem_mb = 0, fsize_kb = 0, nproc = 0, wall = 10000;
  long uid = -1, gid = -1;
  int nonet = 0, i;
  for (i = 1; i < argc; i++) {
    if (!strcmp(argv[i], "--")) { i++; break; }
    else if (!strcmp(argv[i], "--report") && i + 1 < argc) report = argv[++i];
    else if (!strcmp(argv[i], "--cpu") && i + 1 < argc) cpu = atol(argv[++i]);
    else if (!strcmp(argv[i], "--mem") && i + 1 < argc) mem_mb = atol(argv[++i]);
    else if (!strcmp(argv[i], "--fsize") && i + 1 < argc) fsize_kb = atol(argv[++i]);
    else if (!strcmp(argv[i], "--nproc") && i + 1 < argc) nproc = atol(argv[++i]);
    else if (!strcmp(argv[i], "--wall") && i + 1 < argc) wall = atol(argv[++i]);
    else if (!strcmp(argv[i], "--uid") && i + 1 < argc) uid = atol(argv[++i]);
    else if (!strcmp(argv[i], "--gid") && i + 1 < argc) gid = atol(argv[++i]);
    else if (!strcmp(argv[i], "--nonet")) nonet = 1;
    else { fprintf(stderr, "runwrap: bad argument %s\n", argv[i]); return 125; }
  }
  if (i >= argc || !report) { fprintf(stderr, "runwrap: missing program or --report\n"); return 125; }

  long start = now_ms();
  pid_t pid = fork();
  if (pid < 0) { perror("fork"); return 125; }
  if (pid == 0) {
    setpgid(0, 0);
    if (nonet && unshare(CLONE_NEWNET) != 0) { perror("unshare"); _exit(121); }
    if (cpu > 0) set_limit(RLIMIT_CPU, (rlim_t)cpu);
    if (mem_mb > 0) set_limit(RLIMIT_AS, (rlim_t)mem_mb * 1024 * 1024);
    if (fsize_kb > 0) set_limit(RLIMIT_FSIZE, (rlim_t)fsize_kb * 1024);
    set_limit(RLIMIT_CORE, 0);
    if (gid >= 0) {
      if (setgroups(0, NULL) != 0 || setgid((gid_t)gid) != 0) { perror("setgid"); _exit(122); }
    }
    if (uid >= 0) {
      /* RLIMIT_NPROC is per real uid, so apply it after switching user. */
      if (setuid((uid_t)uid) != 0) { perror("setuid"); _exit(123); }
    }
    if (nproc > 0) set_limit(RLIMIT_NPROC, (rlim_t)nproc);
    prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
    execv(argv[i], &argv[i]);
    perror("execv");
    _exit(124);
  }

  int status = 0, timed_out = 0;
  struct rusage ru;
  memset(&ru, 0, sizeof ru);
  for (;;) {
    pid_t r = wait4(pid, &status, WNOHANG, &ru);
    if (r == pid) break;
    if (r < 0 && errno != EINTR) break;
    if (now_ms() - start > wall) {
      timed_out = 1;
      kill(-pid, SIGKILL);
      kill(pid, SIGKILL);
      wait4(pid, &status, 0, &ru);
      break;
    }
    struct timespec ts = {0, 2000000}; /* 2 ms */
    nanosleep(&ts, NULL);
  }
  long wall_ms = now_ms() - start;
  kill(-pid, SIGKILL); /* stray children of the group */
  if (uid > 0) {
    /* Children that forked while the group was being killed may have escaped.
     * Each job slot has its own uid, so kill(-1) as that uid removes every
     * remaining process of the job without touching other jobs. */
    pid_t reaper = fork();
    if (reaper == 0) {
      if (setgid((gid_t)gid) != 0 || setuid((uid_t)uid) != 0) _exit(1);
      for (int k = 0; k < 20; k++) {
        if (kill(-1, SIGKILL) != 0 && errno == ESRCH) break;
        struct timespec ts = {0, 5000000};
        nanosleep(&ts, NULL);
      }
      _exit(0);
    }
    if (reaper > 0) waitpid(reaper, NULL, 0);
  }
  long cpu_ms = ru.ru_utime.tv_sec * 1000L + ru.ru_utime.tv_usec / 1000L +
                ru.ru_stime.tv_sec * 1000L + ru.ru_stime.tv_usec / 1000L;
  int code = WIFEXITED(status) ? WEXITSTATUS(status) : -1;
  int sig = WIFSIGNALED(status) ? WTERMSIG(status) : 0;
  FILE *f = fopen(report, "w");
  if (f) {
    fprintf(f, "exit=%d signal=%d maxrss_kb=%ld cpu_ms=%ld wall_ms=%ld timeout=%d\n",
            code, sig, ru.ru_maxrss, cpu_ms, wall_ms, timed_out);
    fclose(f);
  }
  return 0;
}
