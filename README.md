# Apocalyp-ze!

A zombie shooter for 1 to 4 players, or you and an AI squad, that runs in the browser. Hold a derelict plant through waves of the dead, buy and upgrade guns between waves, beat the boss.

![The AI squad at work](preview.jpg)

## Put it online with GitHub Pages

1. On github.com press **+**, then **New repository**. Name it `apocalyp-ze`, keep it **Public**, press **Create repository**.
2. On the next page press **uploading an existing file**.
3. The game comes in two parts, because GitHub refuses 40 MB in one go. Unzip both. Open the folder of **part 1**, select everything inside it, drag it onto the page, wait until all files are listed and press **Commit changes**. Then press **Add file**, **Upload files** and do the same with **part 2**. Both parts go into the same repository.
4. Open **Settings**, then **Pages**. Under *Branch* choose **main** and **/ (root)**, press **Save**.
5. After a minute or two the game is at `https://YOUR-NAME.github.io/apocalyp-ze/`.

**Updating to a newer version:** do the same with the two new parts in the same repository: **Add file**, then **Upload files**, everything from the unzipped folder (not the zip itself), **Commit changes**, first part 1, then part 2. Files with the same name are replaced. Wait two minutes, then press **Ctrl + F5** on the game page. From this version on, the page also notices by itself when it is an old copy and loads the new one. Everyone in a co-op match needs the same version.

If a file did not arrive, the start screen says which one, and the game starts by itself once it is there.

`index.html` has to sit at the top of the repository, not inside another folder. Opening it straight from your disk does not work, because browsers block game files loaded that way.

## The plant

Ten areas joined in loops: render hall, cold storage, loading dock, tissue lab, boiler room, generators, yard, freight line, filtration and the staff wing.

- **Break through.** Bricked-up and boarded doors, a roller shutter, plasterboard, windows, crates, sandbags, tables and concrete barriers all break under gunfire, explosives or melee. Doors marked with orange paint lead somewhere. The dead tear down everything but brick, steel and concrete, and the big ones charge through those too.
- **Traps.** Yellow levers call the freight train through the rail line, electrify the filtration pools or blow the boiler valves. They cost scrip and need time to recharge. They hurt you as well.
- **28 weapons**, four for each class.

## Seven classes

Trooper, Pyro, Medic, Rigger, Deadeye, Reaper and the **Dual Slingun**: a gun in each hand, fast on foot, at home with headshots. Four pairs of guns fire in turn, tap for the full rate or hold the button. The nail bomb stuns everything around it, and the Crossfire gadget lets both guns fire at once without using up rounds. Its ten skills cover steady aim or quick draws, headshot streaks, piercing shots, fast reloads, slowing and tripping the dead, and firing at full speed in Flatline.

## Skins

Open **Skins** in the menu. Every operator and every weapon can have its own look: pick one of twelve ready-made skins or choose each color yourself (uniform, armor, trim and pattern, or frame, grip, details and pattern), then one of ten patterns, its size, where it goes, and a finish from matte to chrome for guns. Your friends see your skins in online matches. AI mates wear the skins you made for their class. Everything is saved in the browser.

## Look up

Skitters, the ones that crawl, run along walls and ceilings in every room, round corners and across to where you stand, and then let go. You can hear them scratching. Two or three hits shoot them off the wall. They still cannot land on a stronghold.

## Weight and blood

- **Hits have weight.** Bodies jerk where they are struck and are pushed back according to the gun and their size. Shotguns, heavy pistols and explosives knock the small ones off their feet; they lie there for a moment and climb back up. Thrown against a wall they are hurt and stunned. Bodies and limbs on the floor move when they are shot or blasted.
- **Guns have weight.** Every weapon kicks on its own springs, less while aiming. **Camera shake and recoil** in Settings turns the camera part down.
- **Blood stays.** It lands on walls, floors and ceilings, runs down and drips. Pools spread under the bodies, flow together, and whoever walks through leaves tracks.

## HUD size

**Settings**, then **HUD size**, from 60% to 160%. During a match the HUD shows through while you move the slider. On small screens it stops growing before parts of it would touch.

## Hold your ground

- **Strongholds.** Five steel decks, marked A to E, stand in the render hall, loading dock, yard, freight line and filtration. Walk into a ladder to climb. The dead cannot get up there, so they tear at the legs until the deck falls. Weld with **E** to keep it up. Each deck has one ammo box per wave. Gutbags, Scorches, Banshees and bosses still reach you up there.
- **Size is a warning.** Bigger means tougher and harder hitting. Alphas stand a head taller and burn red at the eyes.
- **Bosses.** Six of them, drawn at random each match, each with a random trait (Swift, Colossal, Frenzied or Ironclad). In longer matches a wounded one shows up halfway.
- **Sell and upgrade.** Sell guns back at the pod. Upgrades branch in four steps: the build, an element (Ember, Rime, Arc or Blight), what the element does, and Masterwork.

## The AI squad

Nobody online? Press **Start with the AI squad**. Up to four mates come along, and you choose the class of each one in the menu.

- They fight near you, revive you and each other, and the medic heals the team.
- They climb a stronghold when you do and weld it while you shoot.
- They buy and upgrade guns from their own money.
- **H** makes them hold the spot where you stand. Press **H** again and they follow.
- In an online match they can fill empty seats (switch it on in the lobby). When a friend joins, one of them makes room.

## Play together

Press **Host an online match**, then **Copy invite link**, and send the link to up to three friends. They can also type the four-letter code under **Join a match**. Any friend with a modern browser can join, no account needed. Everyone needs the same version of the game.

It does not matter whether you share a network or live far apart. The game tries these roads by itself:

1. a direct line between the browsers,
2. a public relay (Open Relay by Metered), for strict routers and mobile networks,
3. a backup line over an ordinary secure web connection (a public MQTT server by EMQX, packets are encrypted),
4. through another player who can reach both.

A free public server (PeerJS cloud) introduces the players. If the host leaves, somebody else takes over and the match goes on. Hold **Tab** in a match to see how each friend is connected and the delay.

### If a friend cannot get in

1. Both of you open **Join a match** and press **Run the connection check**. It shows which roads are open from your network.
2. Both press **Ctrl + F5**, so nobody plays an older version.
3. If all roads but the direct one are blocked, try another network, for example a phone hotspot.

### Your own relay (optional, best for regular play)

The relay and the backup line above are free services shared by everybody, with no promise that they are always up. Your own relay is steadier and free for normal use:

1. Make a free account at [metered.ca](https://www.metered.ca/tools/openrelay/) (20 GB a month).
2. Copy the address that ends in `/api/v1/turn/credentials?apiKey=...` from their dashboard.
3. On GitHub open `js/p2p.js`, press the pencil, and paste it between the quotes in the line `own:'',`. Press **Commit changes**.

Anyone who reads the file can see that key. It can only use up your relay allowance, nothing else.

## If the picture fails or stutters

The game starts at a modest detail level and raises it only while your graphics card keeps up. If the browser loses the graphics card, the game says so and restarts with simpler graphics by itself.

If it still happens:

- Add `?safe` to the end of the address, for example `https://YOUR-NAME.github.io/apocalyp-ze/?safe`. This forces the simplest graphics.
- In Chrome open **Settings**, **System** and check that **Use graphics acceleration when available** is on, then restart Chrome.
- Update the graphics driver.
- Close other games and programs that use the graphics card.

## Controls

| Key | Action |
|---|---|
| W A S D, mouse | Move, look |
| Left / right button | Fire / aim |
| R, F | Reload, melee |
| Q, G, T | Heal, throwable, gadget |
| E | Use the pod, throw a trap lever, revive, weld a stronghold, take its ammo |
| H | AI squad: hold this spot, or follow again |
| V | First or third person |
| Tab | Scoreboard |

The full list is in the game under **Controls**. Phones get touch buttons. If it runs slowly, lower **Graphics** in **Settings**.

## Changing things

Nothing is minified. Weapons, enemies and perks are in `js/data.js`, everything that breaks and the three traps in `js/plant.js`, strongholds and boss attacks in `js/holds.js`, selling and upgrades in `js/forge.js`, the look of menus and HUD in `css/game.css`, the AI squad in `js/squad.js`, skins and their presets in `js/skins.js`, matchmaking, relay and backup line at the top of `js/p2p.js`.
