package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"strings"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
)

// Event pictures uploaded from the dashboard. The browser shrinks them first, so they are small enough for the database.

const maxImageBytes = 1.5 * 1024 * 1024

type image struct {
	ID        string    `bson:"_id"`
	Type      string    `bson:"type"`
	Data      []byte    `bson:"data"`
	CreatedAt time.Time `bson:"createdAt"`
	OwnerID   string    `bson:"ownerId,omitempty"` // for pictures of communities and their events, and in conversations
	Scope     string    `bson:"scope,omitempty"`   // who can open it, when not everyone (see savePhoto)
}

func imageType(data []byte) string {
	switch {
	case len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		return "image/webp"
	case bytes.HasPrefix(data, []byte{0xff, 0xd8, 0xff}):
		return "image/jpeg"
	case bytes.HasPrefix(data, []byte("\x89PNG\r\n\x1a\n")):
		return "image/png"
	}
	return ""
}

func decodeImage(in input) (*image, error) {
	data, err := base64.RawStdEncoding.DecodeString(strings.TrimRight(str(in["data"]), "="))
	if len(data) > maxImageBytes {
		return nil, failField(413, "That picture is too large.", "image")
	}
	kind := imageType(data)
	if err != nil || kind == "" {
		return nil, failField(400, "Use a JPG, PNG or WebP picture.", "image")
	}
	return &image{ID: newID(), Type: kind, Data: data, CreatedAt: time.Now()}, nil
}

func (s *Server) saveImage(ctx context.Context, in input) (string, error) {
	im, err := decodeImage(in)
	if err != nil {
		return "", err
	}
	_, err = s.db.images.InsertOne(ctx, im)
	return "/api/images/" + im.ID, err
}

func (s *Server) readImage(ctx context.Context, id string) (*image, error) {
	var im image
	err := s.db.images.FindOne(ctx, bson.M{"_id": id}).Decode(&im)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, fail(404, "Picture not found.")
	}
	return &im, err
}
