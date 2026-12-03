#!/usr/bin/env dotnet
#:package Reverb.Runtime@0.1.0
// reverb-notebook v1

// %% setup
using System.ComponentModel;
using Reverb;

// %% id=items
Enumerable.Range(1, 60)
    .Select(i => new Item($"Item {i}", i * 7 % 61, i % 3 == 0 ? "Red" : "Blue"))
    .Dump("Items");

// %% types
record Item(string Name, [property: DisplayName("Amount (EUR)")] int Amount, string Color);
