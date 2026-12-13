
import * as THREE from "three";

export function createInteraction(player, world, environment) {
  const camera = player.camera ?? player;
  const raycaster = new THREE.Raycaster();
  const direction = new THREE.Vector2(0, 0);

  let message = "Explore the forest and interact with objects.";
  let disposed = false;

  function showMessage(text) {
    message = text;

    const status = document.getElementById("status");
    if (status) {
      status.textContent = `ECO SURVIVOR — ${message}`;
    }
  }

  function changeStat(key, amount, min = 0, max = 100) {
    if (typeof environment[key] !== "number") {
      environment[key] = 100;
    }

    environment[key] = Math.max(
      min,
      Math.min(max, environment[key] + amount)
    );
  }

  function findInteractable(object) {
    let current = object;

    while (current) {
      if (current.userData?.interaction) {
        return current;
      }

      current = current.parent;
    }

    return null;
  }

  function getTarget() {
    raycaster.setFromCamera(direction, camera);

    const objects = world.interactables ?? [];
    const hits = raycaster.intersectObjects(objects, true);

    for (const hit of hits) {
      const target = findInteractable(hit.object);

      if (target) return target;
    }

    return null;
  }

  function interact() {
    if (disposed) return;

    const target = getTarget();

    if (!target) {
      showMessage("Nothing nearby to interact with.");
      return;
    }

    const data = target.userData.interaction;

    switch (data.type) {
      case "waste": {
        target.parent?.remove(target);
        world.interactables = world.interactables.filter(
          (object) => object !== target
        );

        changeStat("waterQuality", 3);
        changeStat("score", 10, -Infinity, Infinity);

        showMessage("Waste collected! Water quality improved. +10 points");
        break;
      }

      case "tree": {
        if (target.userData.onFire) {
          showMessage("This tree is burning! Extinguish the fire first.");
          break;
        }

        if (target.userData.cutDown) {
          showMessage("This tree has already been cut down.");
          break;
        }

        target.userData.cutDown = true;
        target.visible = false;

        changeStat("forestHealth", -5);
        changeStat("biodiversity", -3);
        changeStat("score", -5, -Infinity, Infinity);

        showMessage("Tree cut down. Forest health decreased.");
        break;
      }

      case "sapling": {
        target.userData.interaction = { type: "planted" };

        changeStat("forestHealth", 5);
        changeStat("biodiversity", 3);
        changeStat("score", 10, -Infinity, Infinity);

        showMessage("Tree planted! The forest is recovering. +10 points");
        break;
      }

      case "campfire": {
        if (!world.fireSystem) {
          showMessage("The fire system is not connected yet.");
          break;
        }

        if (world.fireSystem.isBurning(target)) {
          world.fireSystem.extinguish(target);
          showMessage("Campfire extinguished!");
        } else {
          world.fireSystem.ignite(target, { isCampfire: true });
          showMessage("Campfire lit! Watch out for the forest.");
        }

        break;
      }

      case "planted": {
        showMessage("This sapling has already been planted.");
        break;
      }

      default: {
        showMessage(data.label ?? "You interacted with an object.");
      }
    }
  }

  function onKeyDown(event) {
    if (event.code === "KeyE" && !event.repeat) {
      interact();
    }
  }

  window.addEventListener("keydown", onKeyDown);

  function dispose() {
    disposed = true;
    window.removeEventListener("keydown", onKeyDown);
  }

  return {
    interact,
    getTarget,
    showMessage,
    dispose,
  };
}
