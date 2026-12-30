package api

import (
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
)

// Streaks: a day counts when the member posted or replied, in Indian time.
// They are worked out from the posts themselves, so writing and deleting a post earns nothing.

const dayShape = "2006-01-02"

type activeDay struct {
	Day   string `bson:"_id" json:"day"`
	Posts int    `bson:"n" json:"posts"`
}

// streaks takes the active days, oldest first. The current streak is still alive when only today is missing.
func streaks(days []activeDay, today time.Time) (current, longest int) {
	before := func(day string) string {
		t, _ := time.Parse(dayShape, day)
		return t.AddDate(0, 0, -1).Format(dayShape)
	}
	run, last := 0, ""
	for _, d := range days {
		if before(d.Day) != last {
			run = 0
		}
		run++
		last = d.Day
		longest = max(longest, run)
	}
	now := today.In(ist).Format(dayShape)
	if last != "" && (last == now || last == before(now)) {
		current = run
	}
	return current, longest
}

func (s *Server) activity(r *request) error {
	ctx := r.Context()
	m, err := s.memberByHandle(ctx, r.id)
	if err != nil {
		return err
	}
	// Auto-upgrade/refresh stale GitHub data (e.g. old 100-event sync with total=0, or >15m old)
	if m.GitHub != "" && (m.GitHubTotal == 0 || m.GitHubSyncedAt == nil || time.Since(*m.GitHubSyncedAt) > 15*time.Minute) {
		if days, total, latest, err := s.fetchGitHubActivity(ctx, m.GitHub); err == nil && len(days) > 0 {
			now := time.Now()
			if _, uerr := s.db.members.UpdateOne(ctx, bson.M{"_id": m.ID}, bson.M{"$set": bson.M{
				"githubDays": days, "githubTotal": total, "githubCommit": latest, "githubSyncedAt": now,
			}}); uerr == nil {
				m.GitHubDays, m.GitHubTotal, m.GitHubCommit, m.GitHubSyncedAt = days, total, latest, &now
				s.cardCache.del(m.Handle)
			}
		}
	}
	current, longest, total, days, err := s.computeStreak(ctx, m)
	if err != nil {
		return err
	}
	now := time.Now()
	// The calendar shows one year
	from := now.In(ist).AddDate(-1, 0, -7).Format(dayShape)
	for len(days) > 0 && days[0].Day < from {
		days = days[1:]
	}
	var gh *githubInfo
	if m.GitHub != "" {
		gh = &githubInfo{
			Username:           m.GitHub,
			SyncedAt:           iso(m.GitHubSyncedAt),
			CommitDays:         len(m.GitHubDays),
			TotalContributions: m.GitHubTotal,
			LatestCommit:       m.GitHubCommit,
		}
	}
	return r.json(200, object{
		"today":   now.In(ist).Format(dayShape),
		"current": current,
		"longest": longest,
		"total":   total,
		"days":    days,
		"github":  gh,
	})
}
