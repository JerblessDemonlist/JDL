import { store } from "../main.js";
import { embed } from "../util.js";
import { score } from "../score.js";
import { fetchEditors, fetchList, fetchPacks, fetchTiers } from "../content.js";

import Spinner from "../components/Spinner.js";
import LevelAuthors from "../components/List/LevelAuthors.js";

const roleIconMap = {
    owner: "crown",
    admin: "user-gear",
    helper: "user-shield",
    dev: "code",
    trial: "user-lock",
};

// Tags shown in the filter panel, in this order. Any tag not listed here appears under "Other".
const tagGroups = [
    {
        name: 'Gamemodes',
        tags: ['Cube', 'Ship', 'Ball', 'UFO', 'Wave', 'Robot', 'Spider', 'Swing', 'Overall'],
    },
    {
        name: 'Gameplay',
        tags: ['Duals', 'Mirror', '2.2 Ship Physics', 'Fast-Paced', 'Slow-Paced', 'Chokepoints', 'Bossfight', 'Flow', 'Gimmicky', 'High CPS', 'Learny', 'Clicksync', 'Precision', 'Memory', 'Timings', 'Unbalanced', '2 Player'],
    },
    {
        name: 'Created in',
        tags: ['1.5', '1.6', '1.6PS', '1.7', '1.8', '1.9', '1.9PS', '2.0', '2.1', '2.2'],
    }
];

export default {
    components: { Spinner, LevelAuthors },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-list">
<div class="list-container">
    <div class="list-sticky">
        <div class="search-container">
            <input
                type="text"
                v-model="searchQuery"
                placeholder="Search levels..."
                class="search-bar"
            />
            <button v-if="searchQuery" class="search-clear" @click="clearSearch()">✕</button>
        </div>
        <div class="filter-panel">
            <button class="filter-toggle" @click="filterOpen = !filterOpen">
                {{ filterOpen ? 'Hide Filters' : 'Show Filters' }}
            </button>
            <label class="filter-switch">
                <input type="checkbox" v-model="hideMarkers">
                <span class="filter-switch-track"></span>
                <span class="filter-switch-label">Hide marker levels</span>
            </label>
            <div v-if="filterOpen" class="filter-content">
            <div class="filter-length">
                <span class="filter-length-label">Length:</span>
                <input
                    type="text"
                    v-model="minLength"
                    placeholder="Min"
                    title="Minimum length, e.g. 0:45"
                    class="filter-length-input"
                    :class="{ invalid: minLength && minSeconds === null }"
                        />
                        <span class="filter-length-dash">to</span>
                        <input
                            type="text"
                            v-model="maxLength"
                            placeholder="Max"
                            title="Maximum length, e.g. 2:30"
                            class="filter-length-input"
                            :class="{ invalid: maxLength && maxSeconds === null }"
                        />
                      </div>
                <div class="filter-match-toggle">
                    <span class="filter-match-label">Match:</span>
                    <button :class="{ active: !matchAll }" @click="matchAll = false">Any</button>
                    <button :class="{ active: matchAll }" @click="matchAll = true">All</button>
                </div>
                    <div class="filter-tag-groups">
                        <div v-for="group in groupedTags" :key="group.name" class="filter-tag-group">
                            <span class="filter-group-heading">{{ group.name }}</span>
                            <div class="filter-tags">
                                <button
                                    v-for="tag in group.tags"
                                    :key="tag"
                                    class="filter-tag"
                                    :class="{ active: selectedTags.includes(tag) }"
                                    @click="selectedTags.includes(tag) ? selectedTags.splice(selectedTags.indexOf(tag), 1) : selectedTags.push(tag)"
                                >
                                    {{ tag }}
                                </button>
                            </div>
                        </div>
                    </div>
                <button v-if="selectedTags.length > 0 || minLength || maxLength" class="filter-clear" @click="selectedTags = []; minLength = ''; maxLength = ''">
                    Clear Filters
                </button>
            </div>
        </div>
    </div>
                <table class="list" v-if="list">
                    <tr v-for="([level, err], i) in filteredList">
                        <td class="rank">
                            <p class="type-label-lg">{{ rankLabel(list.indexOf(filteredList[i])) }}</p>
                        </td>
                        <td class="level" :class="{ 'active': selected == list.indexOf(filteredList[i]), 'error': !level }">
                            <button @click="selectLevel(list.indexOf(filteredList[i]))">
                                <span class="type-label-lg">{{ level?.name || \`Error (\${err}.json)\` }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <p v-if="level.description" class="level-description">{{ level.description }}</p>
                    <LevelAuthors v-if="!level.marker" :author="level.author" :creators="level.creators" :verifier="level.verifier"></LevelAuthors>
                    <div v-if="levelPacks.length > 0" class="level-packs">
                    <a
                        v-for="pack in levelPacks"
                        :key="pack.id"
                        class="level-pack-badge"
                        href="/packs"
                        :style="pack.tierColor ? { borderColor: pack.tierColor, backgroundColor: pack.tierColor + '33' } : {}"
                        @click.prevent="$router.push({ path: '/packs', query: { pack: pack.id } })"
                    >
                        {{ pack.name }}
                    </a>
                    </div>
                    <iframe class="video" id="videoframe" :src="video" frameborder="0"></iframe>
                    <div class="stats">
                        <div class="stat" v-if="!level.marker">
                            <div class="type-title-sm">Points when completed</div>
                            <p>{{ score(selectedRank, totalRanked, 100, level.percentToQualify) }}</p>
                        </div>
                        <div class="stat">
                            <div class="type-title-sm">ID</div>
                            <p>{{ level.id }}</p>
                        </div>
                        <div class="stat">
                            <div class="type-title-sm">Enjoyment</div>
                            <p>{{ level.enjoyment || 'N/A' }}</p>
                        </div>
                        <div class="stat">
                            <div class="type-title-sm">Length</div>
                            <p>{{ level.length || '1:00' }}</p>
                        </div>
                    </div>
                    <div v-if="level.tags && level.tags.length > 0" class="level-tags">
                        <div class="type-title-sm">Tags</div>
                        <div class="level-tags-list">
                            <span v-for="tag in level.tags" :key="tag" class="level-tag">{{ tag }}</span>
                        </div>
                    </div>
                    <template v-if="!level.marker">
                        <h2>Records</h2>
                        <p v-if="selectedRank <= 998"><strong>{{ level.percentToQualify }}%</strong> or better to qualify</p>
                        <p v-else-if="selectedRank <= 999"><strong>100%</strong> or better to qualify</p>
                        <p v-else>This level does not accept new records.</p>
                        <table class="records">
                            <tr v-for="record in level.records" class="record">
                                <td class="percent">
                                    <p>{{ record.percent }}%</p>
                                </td>
                                <td class="user">
                                    <a :href="record.link" target="_blank" class="type-label-lg">{{ record.user }}</a>
                                </td>
                                <td class="mobile">
                                    <img v-if="record.mobile" :src="\`/assets/phone-landscape\${store.dark ? '-dark' : ''}.svg\`" alt="Mobile">
                                </td>
                                <td class="hz">
                                    <p>{{ record.hz }}Hz</p>
                                </td>
                            </tr>
                        </table>
                    </template>
                </div>
                <div v-else class="level" style="height: 100%; justify-content: center; align-items: center;">
                    <p>(ノಠ益ಠ)ノ彡┻━┻</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <div class="errors" v-show="errors.length > 0">
                        <p class="error" v-for="error of errors">{{ error }}</p>
                    </div>
                    <div class="og">
                        <p class="type-label-md">Website layout made by <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
                    </div>
                    <template v-if="editors">
                        <h3>List Editors</h3>
                        <ol class="editors">
                            <li v-for="editor in editors">
                                <img :src="\`/assets/\${roleIconMap[editor.role]}\${store.dark ? '-dark' : ''}.svg\`" :alt="editor.role">
                                <a v-if="editor.link" class="type-label-lg link" target="_blank" :href="editor.link">{{ editor.name }}</a>
                                <p v-else>{{ editor.name }}</p>
                            </li>
                        </ol>
                    </template>
                    <h2>Information</h2>
                    <p>
                        This is the demonlist for the members of Jerbless, this displays the hardest levels beaten by Jerbless members. Disclaimer: The majority of updates to the original template on this site were vibe-coded.
                    </p>
                    <h3>Enjoyments</h3>
                    <p>
                        Shows the average enjoyment ratings of each level. Opinions are accepted if you have list % on a level. Enjoyments marked with "[!]" are unreliable. 
                    </p>
                    <p>
                        Enjoyments will be marked as unreliable if:<br>
                        1. It only has 2 opinions<br>
                        2. If opinions are drastically different (e.g. all opinions are either 9 or 2)<br>
                        3. If half or more opinions are from list % opinions
                    </p>
                    <p>
                        I will update the system to value completion opinions more than list % opinions.
                    </p>
                    <h3>Tags</h3>
                    <p>
                        Tags tell you what a level is like, here is a full list of what tags mean:
                    </p>
                    <p>
                        Gameplay tags: (Cube, Ship, Ball, UFO, Dual, Wave, Robot, Spider, Swing & Overall) This tag means the level uses a majority of that gamemode, or that the level heavily requires skill on that particular gamemode(s). Overall means there is no particular gamemode that needs more skill.
                    </p>
                    <p>
                        Fast/Slow-Paced: This tag means the level is either fast or slow, pretty self explanitory
                    </p>
                    <p>
                        Timings/Precise: This tag means the level heavily focuses on timings or precise inputs. Timings is typically used for levels with Cube, Ball, UFO, Robot, Spider and Swing. Pecise is typically for Ship and Wave.
                    </p>
                    <p>
                        Claustrophobic/Open: This tag means a level is either very tight or very open.
                    </p>
                    <p>
                        Update Tags: This tag indicates what update a level came out in, this is not applied to 2.1 levels due to the amount.
                    </p>
                    <p>
                        High CPS/Low CPS: This tag indicates the CPS style of the level.
                    </p>
                    <p>
                        Chokepoints/Pre-Drop/Post-Drop/Balanced: These indicate the difficulty style of the level. Chokepoints means the level is reletively balanced with certain clicks or short parts being harder. Pre-Drop means the predrop is the hardest part, and Post-Drop means the post drop is the hardest part. Balanced means there's no discernible hardest part.
                    </p>
                    <p>
                        Bonus tags: (Fuck, Bad Reputation, Good Reputation, Coins, Unrated) Fuck means its either a 2p level or just a wack level. Bad/Good Reputation means the level has a Good/Bad reputation... Pretty self explanitory. Coins means the level has coins and Unrated means it is an unrated means its unrated, also pretty self explanitory.
                    </p>
                    </template>
                    <h3>Submission Requirements</h3>
                    <p>
                        Cheating is not allowed, for a full list of disallowed hacks check here: (currently under maintenance)
                    </p>
                    <p>
                        Completions that are in private copies are not allowed, you must have beaten the level on the rated (or unrated official copy if it is an unrated level) version. If you do use a private copy you must share it with list staff. Verifications obviously do not have to be beaten on a rated copy.
                    </p>
                    <p>
                        You must have clicks or taps audible throughout the whole recording, handcams do not exempt you from this, but it will add more legitimacy to your completion and may give your completion a higher chance of acceptance.
                    </p>
                    <p>
                        The recording must have a previous attempt and entire death animation shown before the completion, unless the completion is on the first attempt, in which case you must show yourself opening the level.
                    </p>
                    <p>
                        The recording must also show the player hit the endwall, or the completion will be invalidated.
                    </p>
                    <p>
                        Do not use secret ways or bugged routes. Swag routes that are roughly the same difficulty as the main path or make the level harder are allowed.
                    </p>
                    <p>
                        Once a level falls onto the Legacy List, we still accept records for said level, it just gives 0 points.
                    </p>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        list: [],
        editors: [],
        packs: [],
        tiers: [],
        loading: true,
        selected: 0,
        searchQuery: '',
        selectedTags: [],
        matchAll: false,
        filterOpen: false,
        hideMarkers: false,
        minLength: '',
        maxLength: '',
        errors: [],
        roleIconMap,
        store,
    }),
    computed: {
        ranks() {
            let next = 0;
            return (this.list || []).map(([level]) => (level && level.marker ? null : ++next));
        },
        totalRanked() {
            return this.ranks.filter((rank) => rank !== null).length;
        },
        selectedRank() {
            return this.ranks[this.selected];
        },
        levelPacks() {
        if (!this.level || !this.packs || !this.list?.length) return [];
        try {
            return this.packs
            .filter((pack) => pack.levels.includes(this.level.id))
            .map((pack) => {
                const tier = this.tiers.find((t) => t.id === pack.tier);
                return {
                    ...pack,
                    tierColor: tier ? tier.color : null,
                };
            });
    } catch {
        return [];
    }
},
allTags() {
    if (!this.list?.length) return [];
    const tags = new Set();
    this.list.forEach(([level]) => {
        if (level?.tags && Array.isArray(level.tags)) {
            level.tags.forEach((tag) => tags.add(tag));
        }
    });
    return [...tags].sort();
},
groupedTags() {
    const available = new Set(this.allTags);
    const used = new Set();
    const groups = tagGroups
        .map((group) => {
            const tags = group.tags.filter((tag) => available.has(tag));
            tags.forEach((tag) => used.add(tag));
            return { name: group.name, tags };
        })
        .filter((group) => group.tags.length > 0);
    const other = this.allTags.filter((tag) => !used.has(tag));
    if (other.length > 0) {
        groups.push({ name: 'Miscellaneous', tags: other });
    }
    return groups;
},
minSeconds() {
    return this.parseLength(this.minLength);
},
maxSeconds() {
    return this.parseLength(this.maxLength);
},
filteredList() {
    return this.list.filter(([level]) => {
        const matchesSearch = !this.searchQuery ||
            level?.name?.toLowerCase().includes(this.searchQuery.toLowerCase());
        const matchesTags = this.selectedTags.length === 0 || (
            this.matchAll
                ? this.selectedTags.every((tag) => level?.tags?.includes(tag))
                : this.selectedTags.some((tag) => level?.tags?.includes(tag))
        );
        const matchesMarker = !this.hideMarkers || !level?.marker;
        const lengthFilterOn = this.minSeconds !== null || this.maxSeconds !== null;
        let matchesLength = true;
        if (lengthFilterOn) {
            const seconds = level ? this.parseLength(level.length || '1:00') : null;
            matchesLength = seconds !== null
                && (this.minSeconds === null || seconds >= this.minSeconds)
                && (this.maxSeconds === null || seconds <= this.maxSeconds);
        }
        return matchesSearch && matchesTags && matchesMarker && matchesLength;
            });
        },
        level() {
            if (!this.list?.length) return null;
            return this.list[this.selected]?.[0];
        },
        video() {
            if (!this.level) return null;
            if (!this.level.showcase) {
                return embed(this.level.verification);
            }
            return embed(
                this.toggledShowcase
                    ? this.level.showcase
                    : this.level.verification
            );
        },
    },
    async mounted() {
        const [list, editors, packs, tiers] = await Promise.all([
            fetchList(),
            fetchEditors(),
            fetchPacks(),
            fetchTiers(),
        ]);

            this.list = list;
            this.editors = editors;
            this.packs = packs;
            this.tiers = tiers;

        const levelId = this.$route?.params?.id;
        if (levelId) {
            const index = this.list.findIndex(([level]) => level && level.id === Number(levelId));
            if (index !== -1) {
                this.selected = index;
            }
        }

        if (!this.list) {
            this.errors = [
                "Failed to load list. Retry in a few minutes or notify list staff.",
            ];
        } else {
            this.errors.push(
                ...this.list
                    .filter(([_, err]) => err)
                    .map(([_, err]) => {
                        return `Failed to load level. (${err}.json)`;
                    })
            );
            if (!this.editors) {
                this.errors.push("Failed to load list editors.");
            }
        }

        this.loading = false;
    },
    methods: {
        embed,
        score,
        parseLength(text) {
            if (!text || !String(text).trim()) return null;
            const parts = String(text).trim().split(':');
            if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) return null;
            return parts.reduce((total, part) => total * 60 + Number(part), 0);
        },
        rankLabel(index) {
            const rank = this.ranks[index];
            if (rank === null) return '-';
            return rank <= 999 ? `#${rank}` : 'Legacy';
        },
        selectLevel(index) {
            this.selected = index;
            const level = this.list[index]?.[0];
            if (level) {
                this.$router.replace(`/list/${level.id}`);
            }
        },
        clearSearch() {
            this.searchQuery = '';
            this.$nextTick(() => {
            const activeButton = document.querySelector('.page-list .list .level.active button');
                if (activeButton) {
                    activeButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            });
        },
    },
};
