#!/usr/bin/env python
"""Calibrates Settings › Knowledge "likely the same task" (`taskDuplicateScore`, FR-TASK-DU-1) with the
real search model (local, no LLM): a new task against an existing one, each embedded as the indexer
embeds a task (`chunking::split_task`: title "KEY title", text "KEY: title (status)" and the
description); the new task has no key yet (`chunking::split_new_task`: its title, then
"title (todo)" and the description).

    sidecar/.venv/bin/python poc/h-create/task_similarity_check.py

The model folder is `CAIRN_EMBED_MODEL_DIR`, else `sidecar/models/embeddinggemma-300m`. Prints the
scores per expected class, so a threshold can be put between them. Texts are made up, in the style
of the samples; many tasks are a title alone, so half of the pairs are.
"""
import os

from similarity_check import Embedder
import similarity_check

if os.environ.get("CAIRN_EMBED_MODEL_DIR"):
    similarity_check.MODEL_DIR = os.environ["CAIRN_EMBED_MODEL_DIR"]

# (class, label, new task (title, description), existing task (key, status, title, description))
PAIRS = [
    ("same", "title only, reworded",
     ("Replace the swivel hose on MMU-07", ""),
     ("MMU-12", "todo", "MMU-07: swap the swivel hose", "")),
    ("same", "title only, other word order",
     ("Fix the login timeout on the sensor dashboard", ""),
     ("SEN-4", "in_progress", "Sensor dashboard login times out, fix", "")),
    ("same", "title only, existing one is done",
     ("Calibrate the EP-40 flow meter", ""),
     ("MMU-3", "done", "EP-40 flow meter calibration", "")),
    ("same", "title only, other verb",
     ("Buy a spare HX-2210 hose", ""),
     ("MMU-18", "todo", "Order a spare hose HX-2210 for the truck", "")),
    ("same", "title only, zh reworded",
     ("更换 MMU-07 的旋转接头软管", ""),
     ("MMU-12", "todo", "MMU-07 旋转软管更换", "")),
    ("same", "with descriptions, reworded",
     ("Order spare stators for the EP-40 pumps",
      "We are down to one spare. Order four stators (part ST-4410) before the wet season."),
     ("MMU-21", "todo", "Buy EP-40 stators",
      "Only one stator left in the store. Need 4 more of ST-4410, ideally before the wet season starts.")),
    ("same", "new has a description, existing is a title",
     ("Update the VPN guide for the new Perth gateway",
      "The gateway address changed last week; the guide still shows the old one."),
     ("IT-9", "todo", "VPN guide: new Perth gateway address", "")),
    ("same", "zh with descriptions",
     ("冬季前检查所有泵的防冻液", "入冬前逐台检查防冻液浓度，不足的补加。"),
     ("MMU-30", "todo", "入冬前检查泵防冻液浓度", "每台泵都要检查，浓度不够要补。")),
    ("same", "en new, zh existing",
     ("Replace the swivel hose on MMU-07", ""),
     ("MMU-12", "todo", "MMU-07 旋转软管更换", "")),
    ("related", "same machine, other part",
     ("Replace the swivel hose on MMU-07", ""),
     ("MMU-14", "todo", "Replace the boom clamp on MMU-07", "")),
    ("related", "same part, other machine",
     ("Replace the swivel hose on MMU-07", ""),
     ("MMU-15", "done", "Replace the swivel hose on MMU-03", "")),
    ("related", "same subject, other work",
     ("Calibrate the EP-40 flow meter", ""),
     ("MMU-8", "todo", "Write a page about EP-40 flow meter calibration", "")),
    ("related", "same screen, other fault",
     ("Fix the login timeout on the sensor dashboard", ""),
     ("SEN-6", "todo", "Sensor dashboard: charts don't load in dark mode", "")),
    ("related", "with descriptions, same area",
     ("Order spare stators for the EP-40 pumps",
      "We are down to one spare. Order four stators (part ST-4410) before the wet season."),
     ("MMU-22", "todo", "Order spare rotors for the EP-40 pumps",
      "Two rotors are worn. Order two of part RT-4410 with the next delivery.")),
    ("related", "zh, same season, other work",
     ("冬季前检查所有泵的防冻液", ""),
     ("MMU-31", "todo", "冬季前更换所有车辆的轮胎", "")),
    ("unrelated", "hose vs VPN",
     ("Replace the swivel hose on MMU-07", ""),
     ("IT-9", "todo", "VPN guide: new Perth gateway address", "")),
    ("unrelated", "calibration vs travel",
     ("Calibrate the EP-40 flow meter", ""),
     ("GEN-2", "todo", "Book flights for the March site visit", "")),
    ("unrelated", "login vs stators",
     ("Fix the login timeout on the sensor dashboard", ""),
     ("MMU-21", "todo", "Buy EP-40 stators", "Only one stator left in the store.")),
    ("unrelated", "zh vs en",
     ("冬季前检查所有泵的防冻液", ""),
     ("SEN-6", "todo", "Sensor dashboard: charts don't load in dark mode", "")),
]


def piece(key, status, title, description):
    """(title, text) of a task's first piece, as `vectors::item_pieces` and `chunking::split_task` give it."""
    return (f"{key} {title}", f"{key}: {title} ({status})\n\n{description}".strip())


def main():
    e = Embedder()
    try:
        print("New task vs existing task (FR-TASK-DU-1):")
        for cls, label, (title, desc), (key, status, old_title, old_desc) in PAIRS:
            new = (title, f"{title} (todo)\n\n{desc}".strip())
            a, b = e.documents([new, piece(key, status, old_title, old_desc)])
            print(f"  {cls:<9} {float(a @ b):.3f}  {label}")
    finally:
        e.close()


if __name__ == "__main__":
    main()
