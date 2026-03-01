#!/usr/bin/env bun

import { Command } from "commander";
import { startCommand, stopCommand, statusCommand, validateCommand, routesCommand, healthCommand } from "./cli/commands";

const program = new Command();

program
  .name("bunker")
  .description("Secure reverse proxy CLI built on Bun")
  .version("0.1.0");

program
  .command("start")
  .description("Start the reverse proxy")
  .option("-c, --config <path>", "Path to config file")
  .option("-p, --port <number>", "Override listen port", parseInt)
  .action(startCommand);

program
  .command("stop")
  .description("Stop the running proxy")
  .option("-c, --config <path>", "Path to config file")
  .option("-f, --force", "Force kill (SIGKILL)")
  .action(stopCommand);

program
  .command("status")
  .description("Show proxy status")
  .option("-c, --config <path>", "Path to config file")
  .action(statusCommand);

program
  .command("validate")
  .description("Validate config file")
  .option("-c, --config <path>", "Path to config file")
  .action(validateCommand);

program
  .command("routes")
  .description("List configured routes")
  .option("-c, --config <path>", "Path to config file")
  .option("-j, --json", "Output as JSON")
  .action(routesCommand);

program
  .command("health")
  .description("Check proxy health")
  .option("-c, --config <path>", "Path to config file")
  .action(healthCommand);

program.parse();
