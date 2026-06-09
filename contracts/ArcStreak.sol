// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Daily streak staking: stake USDC, check in daily. Miss a day = forfeit stake to the pot. Reach target = win pot share.
contract ArcStreak {
    uint256 public constant DAY = 1 days;
    struct Streak { address user; uint256 stake; uint256 targetDays; uint256 currentStreak; uint256 lastCheckin; bool active; bool failed; uint256 createdAt; }
    Streak[] public streaks;
    mapping(address => uint256[]) public myStreaks;
    uint256 public forfeitPot;
    event Started(uint256 indexed id, address user, uint256 stake, uint256 targetDays);
    event CheckedIn(uint256 indexed id, uint256 streak);
    event Completed(uint256 indexed id, uint256 payout);
    event Failed(uint256 indexed id);
    function start(uint256 targetDays) external payable {
        require(msg.value > 0 && targetDays > 0, "Invalid");
        streaks.push(Streak(msg.sender, msg.value, targetDays, 0, block.timestamp - DAY, true, false, block.timestamp));
        myStreaks[msg.sender].push(streaks.length-1);
        emit Started(streaks.length-1, msg.sender, msg.value, targetDays);
    }
    function checkIn(uint256 id) external {
        Streak storage s = streaks[id];
        require(msg.sender == s.user && s.active && !s.failed, "Cannot check in");
        uint256 sinceLast = block.timestamp - s.lastCheckin;
        require(sinceLast >= DAY, "Already checked in today");
        if (sinceLast >= 2 * DAY) {
            // missed a day -> fail, forfeit
            s.failed = true; s.active = false; forfeitPot += s.stake;
            emit Failed(id);
            return;
        }
        s.currentStreak++; s.lastCheckin = block.timestamp;
        emit CheckedIn(id, s.currentStreak);
        if (s.currentStreak >= s.targetDays) {
            s.active = false;
            uint256 bonus = forfeitPot / 10; // 10% of forfeit pot as bonus
            if (bonus > forfeitPot) bonus = forfeitPot;
            forfeitPot -= bonus;
            uint256 payout = s.stake + bonus;
            (bool ok,) = payable(s.user).call{value: payout}(""); require(ok,"f");
            emit Completed(id, payout);
        }
    }
    function getStreak(uint256 id) external view returns (Streak memory) { return streaks[id]; }
    function getMyStreaks(address u) external view returns (uint256[] memory) { return myStreaks[u]; }
    function totalStreaks() external view returns (uint256) { return streaks.length; }
}